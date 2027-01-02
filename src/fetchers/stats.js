// @ts-check
import githubUsernameRegex from "github-username-regex";
import { calculateRank } from "../calculateRank.js";
import { note } from "../common/analytics.js";
import { http } from "../common/http.js";
import { retryer } from "../common/retryer.js";
import {
  CustomError,
  logger,
  MissingParamError,
  request,
  wrapTextMultiline,
} from "../common/utils.js";

// GraphQL queries.
const GRAPHQL_REPOS_FIELD = `
  repositories(first: 100, ownerAffiliations: OWNER, orderBy: {direction: DESC, field: STARGAZERS}, after: $after) {
    totalCount
    nodes {
      name
      stargazerCount
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
`;

const GRAPHQL_REPOS_QUERY = `
  query userInfo($login: String!, $after: String) {
    user(login: $login) {
      ${GRAPHQL_REPOS_FIELD}
    }
  }
`;

const GRAPHQL_STATS_QUERY = `
  query userInfo($login: String!, $after: String, $includeMergedPullRequests: Boolean!, $includeDiscussions: Boolean!, $includeDiscussionsAnswers: Boolean!, $skipContributedTo: Boolean = false, $skipContributions: Boolean = false) {
    user(login: $login) {
      name
      login
      contributionsCollection @skip(if: $skipContributions) {
        totalCommitContributions,
        totalPullRequestReviewContributions
      }
      repositoriesContributedTo(first: 1, contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) @skip(if: $skipContributedTo) {
        totalCount
      }
      pullRequests(first: 1) {
        totalCount
      }
      mergedPullRequests: pullRequests(states: MERGED) @include(if: $includeMergedPullRequests) {
        totalCount
      }
      openIssues: issues(states: OPEN) {
        totalCount
      }
      closedIssues: issues(states: CLOSED) {
        totalCount
      }
      followers {
        totalCount
      }
      repositoryDiscussions @include(if: $includeDiscussions) {
        totalCount
      }
      repositoryDiscussionComments(onlyAnswers: true) @include(if: $includeDiscussionsAnswers) {
        totalCount
      }
      ${GRAPHQL_REPOS_FIELD}
    }
  }
`;

// ponytail: fixed 6s; raise it if normal accounts start hitting the split path
const STATS_QUERY_TIMEOUT = 6000;

const GRAPHQL_CONTRIBUTIONS_QUERY = `
  query userInfo($login: String!) {
    user(login: $login) {
      contributionsCollection {
        totalCommitContributions,
        totalPullRequestReviewContributions
      }
    }
  }
`;

// Asked on its own when the full query is too slow for a big account (see statsFetcher).
const GRAPHQL_CONTRIBUTED_TO_QUERY = `
  query userInfo($login: String!) {
    user(login: $login) {
      repositoriesContributedTo(first: 1, contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) {
        totalCount
      }
    }
  }
`;

/**
 * @typedef {import('axios').AxiosResponse} AxiosResponse Axios response.
 * @typedef {{ name: string, stargazerCount: number }} RepoNode Repository node
 *   as selected by GRAPHQL_REPOS_FIELD.
 */

/**
 * Stats fetcher object.
 *
 * @param {object} variables Fetcher variables.
 * @param {string} token GitHub token.
 * @returns {Promise<AxiosResponse>} Axios response.
 */
const fetcher = (variables, token) => {
  const { after, skipContributedTo } =
    /** @type {{ after?: string, skipContributedTo?: boolean }} */ (variables);
  const query = after ? GRAPHQL_REPOS_QUERY : GRAPHQL_STATS_QUERY;
  return request(
    {
      query,
      variables,
    },
    {
      Authorization: `bearer ${token}`,
    },
    // Normal accounts answer in ~1-2s. Give up on the full query early instead
    // of waiting for GitHub's ~10s limit, and let statsFetcher split it.
    after || skipContributedTo ? undefined : STATS_QUERY_TIMEOUT,
  );
};

/**
 * Fetch stats information for a given username.
 *
 * @param {object} variables Fetcher variables.
 * @param {string} variables.username GitHub username.
 * @param {boolean} variables.includeMergedPullRequests Include merged pull requests.
 * @param {boolean} variables.includeDiscussions Include discussions.
 * @param {boolean} variables.includeDiscussionsAnswers Include discussions answers.
 * @returns {Promise<AxiosResponse>} Axios response.
 *
 * @description This function supports multi-page fetching if the 'FETCH_MULTI_PAGE_STARS' environment variable is set to true.
 */
const statsFetcher = async ({
  username,
  includeMergedPullRequests,
  includeDiscussions,
  includeDiscussionsAnswers,
}) => {
  let stats;
  let hasNextPage = true;
  let endCursor = null;
  while (hasNextPage) {
    const variables = {
      login: username,
      first: 100,
      after: endCursor,
      includeMergedPullRequests,
      includeDiscussions,
      includeDiscussionsAnswers,
    };
    let res;
    try {
      res = await retryer(fetcher, variables);
    } catch (err) {
      // For accounts with many repos GitHub runs contributionsCollection and
      // repositoriesContributedTo one after the other and gives up after ~10s;
      // each can take 5-10s alone. Ask both slow fields on their own, in
      // parallel with the rest. Normal accounts never get here.
      if (
        endCursor ||
        !(err instanceof CustomError) ||
        err.type !== CustomError.GRAPHQL_ERROR
      ) {
        throw err;
      }
      const ask = (query) =>
        retryer(
          (vars, token) =>
            request({ query, variables: vars }, { Authorization: `bearer ${token}` }),
          { login: username },
        );
      const [main, contributedTo, contributions] = await Promise.all([
        retryer(fetcher, { ...variables, skipContributedTo: true, skipContributions: true }),
        // This count alone can pass GitHub's limit for the biggest accounts.
        // The rank doesn't use it, so show the card without that row.
        ask(GRAPHQL_CONTRIBUTED_TO_QUERY).catch(() => null),
        ask(GRAPHQL_CONTRIBUTIONS_QUERY),
      ]);
      note("split", contributedTo?.data.data?.user ? "full" : "no-contribs");
      res = main;
      if (!res.data.errors) {
        if (contributions.data.errors || !contributions.data.data?.user) {
          return contributions;
        }
        Object.assign(
          res.data.data.user,
          contributions.data.data.user,
          contributedTo?.data.data?.user,
        );
      }
    }
    if (res.data.errors) {
      return res;
    }

    // Store stats data.
    /** @type {RepoNode[]} */
    const repoNodes = res.data.data.user.repositories.nodes;
    if (stats) {
      stats.data.data.user.repositories.nodes.push(...repoNodes);
    } else {
      stats = res;
    }

    // Disable multi page fetching on public Vercel instance due to rate limits.
    const repoNodesWithStars = repoNodes.filter(
      (node) => node.stargazerCount !== 0,
    );
    hasNextPage =
      process.env.FETCH_MULTI_PAGE_STARS === "true" &&
      repoNodes.length === repoNodesWithStars.length &&
      res.data.data.user.repositories.pageInfo.hasNextPage;
    endCursor = res.data.data.user.repositories.pageInfo.endCursor;
  }

  return stats;
};

/**
 * Fetch all the commits for all the repositories of a given username.
 *
 * @param {string} username GitHub username.
 * @returns {Promise<number>} Total commits.
 *
 * @description Done like this because the GitHub API does not provide a way to fetch all the commits. See
 * #92#issuecomment-661026467 and #211 for more information.
 */
const totalCommitsFetcher = async (username) => {
  if (!githubUsernameRegex.test(username)) {
    logger.log("Invalid username provided.");
    throw new Error("Invalid username provided.");
  }

  // https://developer.github.com/v3/search/#search-commits
  /**
   * @param {object} variables Fetcher variables.
   * @param {string} token GitHub token.
   * @returns {Promise<AxiosResponse>} Axios response.
   */
  const fetchTotalCommits = (variables, token) => {
    const { login } = /** @type {{ login: string }} */ (variables);
    return http(`https://api.github.com/search/commits?q=author:${login}`, {
      headers: {
        "Content-Type": "application/json",
        Accept: "application/vnd.github.cloak-preview",
        Authorization: `token ${token}`,
      },
    });
  };

  let res;
  try {
    res = await retryer(fetchTotalCommits, { login: username });
  } catch (err) {
    logger.log(err?.message);
    if (err instanceof CustomError) throw err; // keeps its "try again" hint
    // String(err) matches what `new Error(err)` produced before: the Error
    // constructor stringifies a non-string argument the same way.
    throw new Error(String(err));
  }

  // GitHub refuses to search some accounts' commits. The user exists (the main
  // query already succeeded), so retrying every few minutes won't help.
  if (res.status === 422) {
    throw new CustomError(
      "GitHub doesn't allow counting all commits for this user",
      CustomError.COMMITS_NOT_SEARCHABLE,
    );
  }

  const totalCount = res.data.total_count;
  // 0 is a valid answer, unless GitHub gave up before finishing the search.
  if (
    typeof totalCount !== "number" ||
    (totalCount === 0 && res.data.incomplete_results)
  ) {
    throw new CustomError(
      "Could not fetch total commits.",
      CustomError.GITHUB_REST_API_ERROR,
    );
  }
  return totalCount;
};

/**
 * @typedef {import("./types").StatsData} StatsData Stats data.
 */

/**
 * Fetch stats for a given username.
 *
 * @param {string} username GitHub username.
 * @param {boolean} include_all_commits Include all commits.
 * @param {string[]} exclude_repo Repositories to exclude.
 * @param {boolean} include_merged_pull_requests Include merged pull requests.
 * @param {boolean} include_discussions Include discussions.
 * @param {boolean} include_discussions_answers Include discussions answers.
 * @returns {Promise<StatsData>} Stats data.
 */
const fetchStats = async (
  username,
  include_all_commits = false,
  exclude_repo = [],
  include_merged_pull_requests = false,
  include_discussions = false,
  include_discussions_answers = false,
) => {
  if (!username) {
    throw new MissingParamError(["username"]);
  }

  const stats = {
    name: "",
    totalPRs: 0,
    totalPRsMerged: 0,
    mergedPRsPercentage: 0,
    totalReviews: 0,
    totalCommits: 0,
    totalIssues: 0,
    totalStars: 0,
    totalDiscussionsStarted: 0,
    totalDiscussionsAnswered: 0,
    contributedTo: 0,
    rank: { level: "C", percentile: 100 },
  };

  // The REST commit count doesn't depend on the GraphQL result: start both at once.
  const commitsPromise = include_all_commits
    ? totalCommitsFetcher(username)
    : null;
  // If the stats request fails first, its error wins; don't leave this one unhandled.
  commitsPromise?.catch(() => {});

  let res = await statsFetcher({
    username,
    includeMergedPullRequests: include_merged_pull_requests,
    includeDiscussions: include_discussions,
    includeDiscussionsAnswers: include_discussions_answers,
  });

  // Catch GraphQL errors.
  if (res.data.errors) {
    logger.error(res.data.errors);
    if (res.data.errors[0].type === "NOT_FOUND") {
      throw new CustomError(
        res.data.errors[0].message || "Could not fetch user.",
        CustomError.USER_NOT_FOUND,
      );
    }
    if (res.data.errors[0].message) {
      throw new CustomError(
        wrapTextMultiline(res.data.errors[0].message, 90, 1)[0],
        res.statusText,
      );
    }
    throw new CustomError(
      "Something went wrong while trying to retrieve the stats data using the GraphQL API.",
      CustomError.GRAPHQL_ERROR,
    );
  }

  const user = res.data.data.user;

  stats.name = user.name || user.login;

  // if include_all_commits, fetch all commits using the REST API.
  if (include_all_commits) {
    stats.totalCommits = await commitsPromise;
  } else {
    stats.totalCommits = user.contributionsCollection.totalCommitContributions;
  }

  stats.totalPRs = user.pullRequests.totalCount;
  if (include_merged_pull_requests) {
    stats.totalPRsMerged = user.mergedPullRequests.totalCount;
    stats.mergedPRsPercentage =
      (user.mergedPullRequests.totalCount /
        (user.pullRequests.totalCount || 1)) *
      100;
  }
  stats.totalReviews =
    user.contributionsCollection.totalPullRequestReviewContributions;
  stats.totalIssues = user.openIssues.totalCount + user.closedIssues.totalCount;
  if (include_discussions) {
    stats.totalDiscussionsStarted = user.repositoryDiscussions.totalCount;
  }
  if (include_discussions_answers) {
    stats.totalDiscussionsAnswered =
      user.repositoryDiscussionComments.totalCount;
  }
  stats.contributedTo = user.repositoriesContributedTo?.totalCount ?? null;

  // Retrieve stars while filtering out repositories to be hidden.
  let repoToHide = new Set(exclude_repo);

  /** @type {RepoNode[]} */
  const starredRepoNodes = user.repositories.nodes;
  stats.totalStars = starredRepoNodes
    .filter((data) => {
      return !repoToHide.has(data.name);
    })
    .reduce((prev, curr) => {
      return prev + curr.stargazerCount;
    }, 0);

  stats.rank = calculateRank({
    all_commits: include_all_commits,
    commits: stats.totalCommits,
    prs: stats.totalPRs,
    reviews: stats.totalReviews,
    issues: stats.totalIssues,
    repos: user.repositories.totalCount,
    stars: stats.totalStars,
    followers: user.followers.totalCount,
  });

  return stats;
};

export { fetchStats };
export default fetchStats;
