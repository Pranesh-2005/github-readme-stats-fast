import { jest, expect, it, describe } from "@jest/globals";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import pin from "../api/pin.js";
import stats from "../api/index.js";
import wakatime from "../api/wakatime.js";
import streak from "../api/streak.js";
import {
  assertValidGithubParams,
  errorCacheControl,
  CONSTANTS,
  CustomError,
  MissingParamError,
} from "../src/common/utils.js";

const DAY = `max-age=${CONSTANTS.ONE_DAY / 2}, s-maxage=${CONSTANTS.ONE_DAY}, stale-while-revalidate=${CONSTANTS.ONE_DAY}`;
const SHORT = `max-age=${CONSTANTS.ERROR_CACHE_SECONDS / 2}, s-maxage=${CONSTANTS.ERROR_CACHE_SECONDS}, stale-while-revalidate=${CONSTANTS.ONE_DAY}`;

describe("errorCacheControl", () => {
  it("caches errors that won't fix themselves for a day", () => {
    for (const err of [
      new CustomError("Could not fetch user", CustomError.USER_NOT_FOUND),
      new CustomError("Invalid username", CustomError.INVALID_PARAM),
      new CustomError("nope", "WAKATIME_USER_NOT_FOUND"),
      new MissingParamError(["username"]),
      new Error("Not found"),
      new Error("User Repository Not found"),
      new Error("Organization Repository Not found"),
      new Error("Gist not found"),
    ]) {
      expect(errorCacheControl(err)).toBe(DAY);
    }
  });

  it("keeps transient errors short", () => {
    for (const err of [
      new CustomError("Downtime due to GitHub API rate limiting", CustomError.MAX_RETRY),
      new CustomError("Could not fetch streak data.", CustomError.GRAPHQL_ERROR),
      new Error("Unexpected behavior"),
      new Error("socket hang up"),
      undefined,
    ]) {
      expect(errorCacheControl(err)).toBe(SHORT);
    }
  });
});

describe("assertValidGithubParams", () => {
  it("accepts real names and missing values", () => {
    for (const p of [
      {},
      { username: "Pranesh-2005" },
      { username: "user_corp" },
      { username: "a", repo: "github-readme-stats" },
      { username: "a", repo: "my.repo_v2" },
    ]) {
      expect(() => assertValidGithubParams(p)).not.toThrow();
    }
  });

  it("rejects junk", () => {
    for (const p of [
      { username: "Pranesh-2005\\" },
      { username: "" },
      { username: "a b" },
      { username: "a/b" },
      { username: ["a", "b"] },
      { username: "x".repeat(65) },
      { username: "ok", repo: "bad/repo" },
    ]) {
      expect(() => assertValidGithubParams(p)).toThrow(CustomError);
    }
  });
});

describe("invalid name end to end", () => {
  it("answers with a day-cached error card and never calls GitHub", async () => {
    const mock = new MockAdapter(axios);
    const req = { query: { username: "Pranesh 2005", repo: "x" } };
    const res = { setHeader: jest.fn(), send: jest.fn() };

    await pin(req, res);

    expect(mock.history.post.length).toBe(0);
    expect(res.setHeader).toBeCalledWith("Cache-Control", DAY);
    expect(res.send.mock.calls[0][0]).toContain("Invalid username");
    mock.restore();
  });
});

describe("escaped markdown URLs", () => {
  it("renders the real card when params end in a backslash", async () => {
    const mock = new MockAdapter(axios);
    mock.onPost("https://api.github.com/graphql").reply(200, {
      data: {
        user: {
          repository: {
            name: "x",
            nameWithOwner: "Pranesh-2005/x",
            isPrivate: false,
            description: "d",
            primaryLanguage: null,
            stargazerCount: 1,
            forkCount: 1,
          },
        },
        organization: null,
      },
    });
    const req = { query: { username: "Pranesh-2005\\", repo: "x\\" } };
    const res = { setHeader: jest.fn(), send: jest.fn() };

    await pin(req, res);

    expect(JSON.parse(mock.history.post[0].data).variables).toMatchObject({
      login: "Pranesh-2005",
      repo: "x",
    });
    expect(res.send.mock.calls[0][0]).not.toContain("Something went wrong");
    mock.restore();
  });
});

describe("upstream failures", () => {
  const GRAPHQL = "https://api.github.com/graphql";
  const SEARCH = "https://api.github.com/search/commits?q=author:a";
  const call = async (handler, query, setup) => {
    const mock = new MockAdapter(axios);
    setup(mock);
    const res = { setHeader: jest.fn(), send: jest.fn() };
    await handler({ query }, res);
    mock.restore();
    const cache = res.setHeader.mock.calls.find((c) => c[0] === "Cache-Control");
    return { svg: res.send.mock.calls[0][0], cache: cache[1] };
  };

  it.each([
    ["504 page", (m) => m.onPost(GRAPHQL).reply(504, "<html></html>")],
    ["empty 200", (m) => m.onPost(GRAPHQL).reply(200, "")],
    ["network error", (m) => m.onPost(GRAPHQL).networkError()],
    ["rate limit", (m) => m.onPost(GRAPHQL).reply(403, { message: "limit" })],
  ])("GitHub %s: clear message, short cache", async (_, setup) => {
    for (const handler of [stats, pin]) {
      const { svg, cache } = await call(
        handler,
        { username: "a", repo: "x" },
        setup,
      );
      expect(svg).toContain("GitHub timed out or is busy");
      expect(svg).toContain("Please try again later");
      expect(cache).toBe(SHORT);
    }
  });

  const user = {
    name: "a",
    login: "a",
    contributionsCollection: {
      totalCommitContributions: 1,
      totalPullRequestReviewContributions: 1,
    },
    repositoriesContributedTo: { totalCount: 1 },
    pullRequests: { totalCount: 1 },
    openIssues: { totalCount: 1 },
    closedIssues: { totalCount: 1 },
    followers: { totalCount: 1 },
    repositories: { totalCount: 0, nodes: [], pageInfo: {} },
  };

  it("caches an unsearchable user's all-commits card for a day", async () => {
    const query = { username: "a", include_all_commits: "true" };
    const ok = (m) => m.onPost(GRAPHQL).reply(200, { data: { user } });
    const hidden = await call(stats, query, (m) => {
      ok(m);
      m.onGet(SEARCH).reply(422, { message: "Validation Failed" });
    });
    expect(hidden.svg).toContain("include_all_commits=true");
    expect(hidden.cache).toBe(DAY);

    const outage = await call(stats, query, (m) => {
      ok(m);
      m.onGet(SEARCH).reply(502, "");
    });
    expect(outage.svg).toContain("GitHub timed out or is busy");
    expect(outage.cache).toBe(SHORT);
  });

  it("only day-caches WakaTime errors that mean a missing user", async () => {
    const at = (status) =>
      call(wakatime, { username: "a" }, (m) => m.onGet().reply(status, {}));
    expect((await at(404)).cache).toBe(DAY);
    expect((await at(503)).cache).toBe(SHORT);
    expect((await at(429)).cache).toBe(SHORT);
  });

  it("shows 0 commits and 0% merged instead of an error or NaN", async () => {
    const query = {
      username: "a",
      include_all_commits: "true",
      show: "prs_merged_percentage",
    };
    const zero = {
      ...user,
      pullRequests: { totalCount: 0 },
      mergedPullRequests: { totalCount: 0 },
    };
    const reply = (search) => (m) => {
      m.onPost(GRAPHQL).reply(200, { data: { user: zero } });
      m.onGet(SEARCH).reply(200, search);
    };
    const { svg } = await call(stats, query, reply({ total_count: 0 }));
    expect(svg).not.toContain("NaN");
    expect(svg).not.toContain("Something went wrong");

    const gaveUp = { total_count: 0, incomplete_results: true };
    const fresh = { ...query, exclude_repo: "z" }; // skip the data cache
    const partial = await call(stats, fresh, reply(gaveUp));
    expect(partial.cache).toBe(SHORT);
  });

  it("rejects a bad api_domain without calling it", async () => {
    for (const api_domain of ["127.0.0.1:1", "localhost", "a@b.com", "b.com/x?y="]) {
      const { svg, cache } = await call(
        wakatime,
        { username: "a", api_domain },
        (m) => m.onGet().reply(200, {}),
      );
      expect(svg).toContain("Invalid api_domain");
      expect(cache).toBe(DAY);
    }
  });

  it("streak: day-caches a missing user, never shows a partial total", async () => {
    process.env.PAT_1 ||= "test";
    const missing = await call(streak, { username: "a" }, (m) =>
      m.onPost(GRAPHQL).reply(200, {
        data: { user: null },
        errors: [{ type: "NOT_FOUND", message: "nope" }],
      }),
    );
    expect(missing.cache).toBe(DAY);

    const years = { contributionYears: [2025, 2026] };
    const partial = await call(streak, { username: "a" }, (m) =>
      m
        .onPost(GRAPHQL)
        .replyOnce(200, { data: { user: { contributionsCollection: years } } })
        .onPost(GRAPHQL)
        .reply(200, {
          data: { user: { y2025: null, y2026: null } },
          errors: [{ message: "Something went wrong" }],
        }),
    );
    expect(partial.svg).toContain("GitHub timed out or is busy");
    expect(partial.cache).toBe(SHORT);
  });
});
