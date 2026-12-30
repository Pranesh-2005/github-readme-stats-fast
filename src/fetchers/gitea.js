// @ts-check
import { createRequire } from "node:module";
import { http } from "../common/http.js";
import { CustomError } from "../common/utils.js";

const require = createRequire(import.meta.url);
const languageColors = require("../common/languageColors.json");

// More servers can be allowed with the GIT_DOMAINS env variable.
const DEFAULT_DOMAINS = ["codeberg.org", "gitea.com"];
const CARD_TIMEOUT = 8000;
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

const normalize = (domain) => domain.trim().toLowerCase().replace(/\/+$/, "");

const isAllowed = (domain) =>
  [...DEFAULT_DOMAINS, ...(process.env.GIT_DOMAINS || "").split(",")]
    .map(normalize)
    .filter(Boolean)
    .includes(domain);

/**
 * Open the public API of an allowed Gitea or Forgejo server for one card. All
 * requests share one time limit, follow no redirects and never send a token.
 *
 * @param {string} git_domain Server domain.
 * @returns {(path: string, missing: string) => Promise<any>} GET function: takes the API path and the message for a 404.
 */
const openServer = (git_domain) => {
  const domain = typeof git_domain === "string" ? normalize(git_domain) : "";
  if (!isAllowed(domain)) {
    throw new CustomError(
      "This git_domain is not allowed",
      CustomError.INVALID_PARAM,
    );
  }
  const deadline = Date.now() + CARD_TIMEOUT;

  return async (path, missing) => {
    try {
      const { data } = await http(`https://${domain}/api/v1${path}`, {
        timeout: Math.max(1, deadline - Date.now()),
        maxRedirects: 0,
      });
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
  const get = openServer(domain);
  const repo = await get(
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
  const get = openServer(domain);
  const repos = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const found = await get(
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
  const get = openServer(domain);
  const heatmap = await get(`/users/${username}/heatmap`, "User not found");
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
