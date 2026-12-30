// @ts-check
import { createRequire } from "node:module";
import { http } from "../common/http.js";
import { CustomError, PUBLIC_DOMAIN } from "../common/utils.js";

const require = createRequire(import.meta.url);
const languageColors = require("../common/languageColors.json");

const TIMEOUT = 5000;
const PAGE_SIZE = 50;
const MAX_PAGES = 4;
const MAX_REPOS = 30;
const MAX_LANGS_PER_REPO = 10;
const DAY = 24 * 60 * 60 * 1000;

const NAME = /^[\w.-]{1,100}$/;
// The cards print language names as they are, so only let safe characters through.
const LANGUAGE = /^[\w .+#'()/*-]{1,60}$/;

const count = (value) => (Number(value) > 0 ? Number(value) : 0);

const languageOf = (name) => ({
  name,
  color: Object.hasOwn(languageColors, name) ? languageColors[name] : null,
});

/**
 * GET from the public API of a Gitea or Forgejo server. Never sends a token.
 *
 * @param {string} domain Server domain, with an optional port and path.
 * @param {string} path API path.
 * @param {string} missing Message when the server says it does not exist.
 * @returns {Promise<any>} Parsed response.
 */
const get = async (domain, path, missing) => {
  if (typeof domain !== "string" || !PUBLIC_DOMAIN.test(domain)) {
    throw new CustomError("Invalid git_domain", CustomError.INVALID_PARAM);
  }
  try {
    const { data } = await http(
      `https://${domain.replace(/\/$/, "")}/api/v1${path}`,
      { timeout: TIMEOUT },
    );
    return data;
  } catch (err) {
    if (err.response?.status === 404) {
      throw new CustomError(missing, CustomError.INVALID_PARAM);
    }
    throw new CustomError(
      "Could not reach the git server",
      CustomError.GIT_SERVER_ERROR,
    );
  }
};

const assertName = (name, message) => {
  if (!NAME.test(String(name))) {
    throw new CustomError(message, CustomError.INVALID_PARAM);
  }
};

/**
 * Fetch one repository, in the shape `fetchRepo` returns.
 *
 * @param {string} username Owner of the repository.
 * @param {string} reponame Repository name.
 * @param {string} domain Server domain.
 * @returns {Promise<import("./types").RepositoryData>} Repository data.
 */
const fetchGiteaRepo = async (username, reponame, domain) => {
  assertName(username, "Invalid username");
  assertName(reponame, "Invalid repo name");
  const repo = await get(
    domain,
    `/repos/${username}/${reponame}`,
    "Repository not found",
  );
  const name = NAME.test(repo.name) ? repo.name : reponame;
  const owner = NAME.test(repo.owner?.login) ? repo.owner.login : username;
  const stars = count(repo.stars_count);

  return {
    name,
    nameWithOwner: `${owner}/${name}`,
    isPrivate: false,
    isArchived: repo.archived === true,
    isTemplate: repo.template === true,
    stargazerCount: stars,
    starCount: stars,
    description: String(repo.description || ""),
    // @ts-ignore
    primaryLanguage: LANGUAGE.test(repo.language || "")
      ? languageOf(repo.language)
      : null,
    forkCount: count(repo.forks_count),
  };
};

/**
 * Fetch the languages of the user's most recently updated repositories, in the
 * shape GitHub's GraphQL API returns them. Forks and mirrors are left out.
 *
 * @param {string} username Username.
 * @param {string} domain Server domain.
 * @returns {Promise<object[]>} Repository nodes.
 */
const fetchGiteaLanguages = async (username, domain) => {
  assertName(username, "Invalid username");
  const repos = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const found = await get(
      domain,
      `/users/${username}/repos?limit=${PAGE_SIZE}&page=${page}`,
      "User not found",
    );
    repos.push(...found);
    if (found.length < PAGE_SIZE) {
      break;
    }
  }

  return Promise.all(
    repos
      .filter(
        ({ name, fork, mirror, empty }) =>
          NAME.test(name) && !fork && !mirror && !empty,
      )
      .sort((x, y) => Date.parse(y.updated_at) - Date.parse(x.updated_at))
      .slice(0, MAX_REPOS)
      .map(async ({ name }) => {
        const languages = await get(
          domain,
          `/repos/${username}/${name}/languages`,
          "Repository not found",
        );
        return {
          name,
          languages: {
            edges: Object.entries(languages || {})
              .map(([lang, size]) => ({
                size: count(size),
                node: languageOf(lang),
              }))
              .filter(({ size, node }) => size && LANGUAGE.test(node.name))
              .sort((a, b) => b.size - a.size)
              .slice(0, MAX_LANGS_PER_REPO),
          },
        };
      }),
  );
};

/**
 * Fetch the user's contributions per day ("YYYY-MM-DD" to count), in UTC. The
 * server only keeps its activity graph for about the last year.
 *
 * @param {string} username Username.
 * @param {string} domain Server domain.
 * @returns {Promise<Record<string, number>>} Contributions per day.
 */
const fetchGiteaContributions = async (username, domain) => {
  assertName(username, "Invalid username");
  const heatmap = await get(
    domain,
    `/users/${username}/heatmap`,
    "User not found",
  );
  const now = Date.now();
  /** @type {Record<string, number>} */
  const contributions = {};
  for (const { timestamp, contributions: added } of heatmap || []) {
    const time = Number(timestamp) * 1000;
    if (!count(added) || !(time > now - 400 * DAY && time < now + DAY)) {
      continue;
    }
    const day = new Date(time).toISOString().slice(0, 10);
    contributions[day] = (contributions[day] || 0) + count(added);
  }
  return contributions;
};

export { fetchGiteaRepo, fetchGiteaLanguages, fetchGiteaContributions };
