import { jest, expect, it, describe } from "@jest/globals";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import pin from "../api/pin.js";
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
