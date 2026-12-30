import "@testing-library/jest-dom";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import statsApi from "../api/index.js";
import pinApi from "../api/pin.js";
import streakApi from "../api/streak.js";
import topLangsApi from "../api/top-langs.js";
import {
  fetchGiteaContributions,
  fetchGiteaLanguages,
  fetchGiteaRepo,
} from "../src/fetchers/gitea.js";
import { fetchTopLanguages } from "../src/fetchers/top-languages.js";

const API = "https://git.example.com/api/v1";
const git_domain = "git.example.com";
const mock = new MockAdapter(axios);

const call = async (handler, query) => {
  const res = { setHeader: jest.fn(), send: jest.fn() };
  await handler({ query }, res);
  return res.send.mock.calls[0][0];
};

const repo = {
  name: "tool",
  owner: { login: "alice" },
  description: "A <b>tool</b>",
  language: "Go",
  stars_count: 12,
  forks_count: 3,
  archived: false,
  template: false,
};

const mockLanguages = (languages) => {
  mock
    .onGet(new RegExp(`^${API}/users/alice/repos`))
    .reply(200, [
      ...Object.keys(languages).map((name) => ({ name })),
      { name: "a-fork", fork: true },
      { name: "a-mirror", mirror: true },
      { name: "nothing-yet", empty: true },
    ]);
  for (const [name, value] of Object.entries(languages)) {
    mock.onGet(`${API}/repos/alice/${name}/languages`).reply(200, value);
  }
};

const secondsAgo = (days) => Math.floor(Date.now() / 1000) - days * 86400;

beforeEach(() => {
  process.env.PAT_1 = "secret-token";
});

afterEach(() => {
  mock.reset();
  delete process.env.PAT_1;
});

describe("git_domain", () => {
  it("maps a repository to the pin card's data", async () => {
    mock.onGet(`${API}/repos/alice/tool`).reply(200, repo);
    expect(await fetchGiteaRepo("alice", "tool", git_domain)).toMatchObject({
      name: "tool",
      nameWithOwner: "alice/tool",
      starCount: 12,
      forkCount: 3,
      primaryLanguage: { name: "Go", color: "#00ADD8" },
    });
  });

  it("adds up languages over all repositories", async () => {
    mockLanguages({ one: { Go: 100, Shell: 5 }, two: { Go: 50 } });
    const langs = await fetchTopLanguages("alice", [], 1, 0, git_domain);
    expect(langs.Go).toMatchObject({ size: 150, count: 2, color: "#00ADD8" });
    expect(Object.keys(langs)).toEqual(["Go", "Shell"]);
  });

  it("honours exclude_repo", async () => {
    mockLanguages({ one: { Go: 100 }, two: { Shell: 50 } });
    const langs = await fetchTopLanguages("alice", ["one"], 1, 0, git_domain);
    expect(Object.keys(langs)).toEqual(["Shell"]);
  });

  it("adds up contributions per day and skips bad entries", async () => {
    const today = Math.floor(Date.now() / 86400000) * 86400;
    mock.onGet(`${API}/users/alice/heatmap`).reply(200, [
      { timestamp: today, contributions: 2 },
      { timestamp: today + 1, contributions: 3 },
      { timestamp: 1, contributions: 9 },
      { timestamp: 1e15, contributions: 9 },
      { timestamp: today, contributions: "<b>" },
    ]);
    expect(await fetchGiteaContributions("alice", git_domain)).toEqual({
      [new Date(today * 1000).toISOString().slice(0, 10)]: 5,
    });
  });

  it("drops unsafe values from the server", async () => {
    mockLanguages({
      one: { "<script>": 10, Go: "<b>", constructor: 5, Shell: 1 },
    });
    const [{ languages }] = await fetchGiteaLanguages("alice", git_domain);
    expect(languages.edges).toEqual([
      { size: 5, node: { name: "constructor", color: null } },
      { size: 1, node: { name: "Shell", color: "#89e051" } },
    ]);

    mock.onGet(`${API}/repos/alice/tool`).reply(200, {
      ...repo,
      name: "<script>",
      language: "<script>",
      stars_count: "<script>",
    });
    const svg = await call(pinApi, {
      username: "alice",
      repo: "tool",
      git_domain,
    });
    expect(svg).toContain("tool");
    expect(svg).not.toContain("<script>");
    expect(svg).not.toContain("<b>");
  });

  it("renders all three cards without GitHub or a token", async () => {
    mockLanguages({ one: { Go: 100 } });
    mock.onGet(`${API}/repos/alice/tool`).reply(200, repo);
    mock
      .onGet(`${API}/users/alice/heatmap`)
      .reply(200, [{ timestamp: secondsAgo(1), contributions: 4 }]);
    const q = { username: "alice", git_domain };

    expect(await call(topLangsApi, q)).toContain("Go");
    expect(await call(pinApi, { ...q, repo: "tool" })).toContain("tool");
    delete process.env.PAT_1;
    expect(await call(streakApi, q)).not.toContain("Something went wrong");

    const requests = Object.values(mock.history).flat();
    expect(requests.length).toBeGreaterThan(3);
    for (const { url, headers } of requests) {
      expect(url.startsWith(`${API}/`)).toBe(true);
      expect(JSON.stringify(headers || {})).not.toMatch(
        /authorization|secret/i,
      );
    }
  });

  it("keeps GitHub and git servers apart in the cache", async () => {
    mock.onGet(`${API}/repos/alice/tool`).reply(200, repo);
    mock
      .onGet("https://other.example.com/api/v1/repos/alice/tool")
      .reply(200, { ...repo, description: "Another server" });
    const q = { username: "alice", repo: "tool" };
    await call(pinApi, { ...q, git_domain });
    expect(
      await call(pinApi, { ...q, git_domain: "other.example.com" }),
    ).toContain("Another server");
  });

  it("rejects bad domains and names without calling them", async () => {
    for (const bad of [
      "127.0.0.1",
      "localhost",
      "a@b.com",
      "b.com/x?y=",
      ["a.com"],
    ]) {
      await expect(fetchGiteaRepo("alice", "tool", bad)).rejects.toThrow(
        "Invalid git_domain",
      );
    }
    await expect(fetchGiteaRepo("a/b", "tool", git_domain)).rejects.toThrow(
      "Invalid username",
    );
    expect(mock.history.get || []).toHaveLength(0);
  });

  it("explains missing repositories, dead servers and the stats card", async () => {
    mock.onGet(`${API}/repos/alice/none`).reply(404);
    mock.onGet(`${API}/repos/alice/down`).reply(502);
    const q = { username: "alice", git_domain };
    expect(await call(pinApi, { ...q, repo: "none" })).toContain("not found");
    expect(await call(pinApi, { ...q, repo: "down" })).toContain(
      "Could not reach",
    );
    expect(await call(statsApi, q)).toContain("support git_domain yet");
  });
});
