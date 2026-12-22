/**
 * @jest-environment node
 *
 * Cache-layer tests for the "fast" fork.
 *
 * Upstream github-readme-stats has no caching layer, so its tests cover
 * fetchers/renderers only. These cover what this fork adds: microCache
 * (data) + svgCache (rendered SVG), and the cache keys that feed them.
 *
 * Style follows upstream tests/api.test.js: @jest/globals, MockAdapter,
 * and a faker() helper building plain req/res objects.
 */
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";

import statsApi from "../api/index.js";
import topLangsApi from "../api/top-langs.js";
import pinApi from "../api/pin.js";
import gistApi from "../api/gist.js";
import wakatimeApi from "../api/wakatime.js";
import streakApi from "../api/streak.js";

const mock = new MockAdapter(axios);

process.env.PAT_1 = "test-token-1";
process.env.GITHUB_TOKEN = "test-token-1";

// --- fixtures ------------------------------------------------------------
// Values deliberately > 999 so number_format=short/long actually differ.
const statsUser = {
  name: "Test User",
  login: "testuser",
  contributionsCollection: {
    totalCommitContributions: 123456,
    totalPullRequestReviewContributions: 12345,
    restrictedContributionsCount: 5432,
    contributionYears: [2024],
  },
  repositoriesContributedTo: { totalCount: 5678 },
  pullRequests: { totalCount: 20123 },
  mergedPullRequests: { totalCount: 15987 },
  openIssues: { totalCount: 3456 },
  closedIssues: { totalCount: 7654 },
  followers: { totalCount: 50321 },
  repositoryDiscussions: { totalCount: 4321 },
  repositoryDiscussionComments: { totalCount: 2109 },
  repositories: {
    totalCount: 8765,
    nodes: [{ name: "repoA", stargazerCount: 42999 }],
    pageInfo: { hasNextPage: false, endCursor: null },
  },
};

const langNodes = {
  nodes: [
    {
      name: "repoA",
      languages: {
        edges: [{ size: 1000, node: { color: "#f00", name: "JavaScript" } }],
      },
    },
    {
      name: "repoB",
      languages: {
        edges: [{ size: 500, node: { color: "#0f0", name: "Python" } }],
      },
    },
  ],
};

const repoData = {
  user: {
    repository: {
      name: "repoA",
      nameWithOwner: "testuser/repoA",
      isPrivate: false,
      isArchived: false,
      isTemplate: false,
      stargazerCount: 42999,
      description: "a repo",
      primaryLanguage: { color: "#f00", id: "1", name: "JavaScript" },
      forkCount: 7654,
    },
  },
  organization: null,
};

const gistData = {
  viewer: {
    gist: {
      name: "gist-id",
      description: "a gist",
      owner: { login: "testuser" },
      stargazerCount: 5432,
      forks: { totalCount: 2109 },
      files: [{ name: "a.js", language: { name: "JavaScript" }, size: 100 }],
    },
  },
};

// WakaTime payload differs per api_domain so an SVG collision is visible.
const wakaTimeData = (host) => {
  const isDefault = host === "wakatime.com";
  return {
    data: {
      human_readable_range: `range-from-${host}`,
      languages: [
        {
          name: isDefault ? "JavaScript" : "Rust",
          text: isDefault ? "10 hrs" : "99 hrs",
          hours: isDefault ? 10 : 99,
          minutes: 0,
          percent: 100,
          digital: isDefault ? "10:00" : "99:00",
        },
      ],
    },
  };
};

// --- mock wiring ---------------------------------------------------------
beforeEach(() => {
  mock.reset();

  mock.onGet(/\/api\/v1\/users\/.+\/stats/).reply((config) => {
    return [200, wakaTimeData(new URL(config.url).host)];
  });

  mock.onPost("https://api.github.com/graphql").reply((config) => {
    const body = typeof config.data === "string" ? config.data : "";
    if (body.includes("contributionYears") && !body.includes("repositories(")) {
      return [200, { data: { user: { contributionsCollection: { contributionYears: [2024] } } } }];
    }
    if (body.includes("contributionCalendar")) {
      return [
        200,
        {
          data: {
            user: {
              y2024: {
                contributionCalendar: {
                  weeks: [
                    {
                      contributionDays: [
                        { date: "2024-01-01", contributionCount: 3 },
                        { date: "2024-01-02", contributionCount: 1 },
                      ],
                    },
                  ],
                },
              },
            },
          },
        },
      ];
    }
    if (body.includes("gist")) {
      return [200, { data: gistData }];
    }
    if (body.includes("repository(")) {
      return [200, { data: repoData }];
    }
    if (body.includes("languages(first")) {
      return [200, { data: { user: { repositories: langNodes } } }];
    }
    return [200, { data: { user: statsUser } }];
  });
});

afterEach(() => {
  mock.reset();
  jest.clearAllMocks();
});

/**
 * Build req/res the way upstream tests/api.test.js does, and return the
 * SVG the handler sent.
 */
const faker = async (api, query) => {
  const req = { query };
  const res = { setHeader: jest.fn(), send: jest.fn() };
  await api(req, res);
  return res.send.mock.calls[0][0];
};

/** Total upstream calls made (GraphQL POSTs + WakaTime GETs). */
const netCalls = () => mock.history.post.length + mock.history.get.length;

const isSvg = (s) => typeof s === "string" && s.trim().startsWith("<svg");
const isErrorCard = (s) =>
  typeof s === "string" && s.includes("Something went wrong");

// A fresh username per test keeps the module-level caches from leaking
// state between tests (the caches are process-global by design).
let n = 0;
const uniq = (p) => `${p}-${Date.now()}-${n++}`;

describe("Cache keys: data-affecting params must not collide", () => {
  it("top-langs: size_weight/count_weight are part of the data key", async () => {
    const u = uniq("tl");
    const a = await faker(topLangsApi, { username: u, size_weight: "1", count_weight: "0" });
    const b = await faker(topLangsApi, { username: u, size_weight: "0", count_weight: "1" });

    expect(isSvg(a)).toBe(true);
    expect(isSvg(b)).toBe(true);
    expect(netCalls()).toBe(2);
    expect(a).not.toBe(b);
  });

  it("top-langs: exclude_repo is part of the data key", async () => {
    const u = uniq("tl");
    await faker(topLangsApi, { username: u, exclude_repo: "repoA" });
    await faker(topLangsApi, { username: u, exclude_repo: "repoB" });

    expect(netCalls()).toBe(2);
  });

  it("stats: `show` is part of the data key", async () => {
    const u = uniq("st");
    const a = await faker(statsApi, { username: u });
    const b = await faker(statsApi, { username: u, show: "prs_merged" });

    expect(netCalls()).toBe(2);
    expect(a).not.toBe(b);
  });

  it("stats: exclude_repo is part of the data key", async () => {
    const u = uniq("st");
    await faker(statsApi, { username: u, exclude_repo: "x" });
    await faker(statsApi, { username: u, exclude_repo: "y" });

    expect(netCalls()).toBe(2);
  });

  it("wakatime: api_domain is part of both the data key and the svg key", async () => {
    const u = uniq("wk");
    const a = await faker(wakatimeApi, { username: u });
    const b = await faker(wakatimeApi, { username: u, api_domain: "hackatime.dev" });

    expect(netCalls()).toBe(2);
    expect(mock.history.get.some((c) => c.url.includes("wakatime.com"))).toBe(true);
    expect(mock.history.get.some((c) => c.url.includes("hackatime.dev"))).toBe(true);
    expect(a).not.toBe(b);
  });

  it("pin: repo is part of the data key", async () => {
    const u = uniq("pin");
    await faker(pinApi, { username: u, repo: "r1" });
    await faker(pinApi, { username: u, repo: "r2" });

    expect(netCalls()).toBe(2);
  });

  it("gist: id is part of the data key", async () => {
    await faker(gistApi, { id: uniq("g") });
    await faker(gistApi, { id: uniq("g") });

    expect(netCalls()).toBe(2);
  });
});

describe("Caching still works", () => {
  it("serves an identical repeat request from cache (1 upstream call)", async () => {
    const q = { username: uniq("c"), theme: "dark" };
    const a = await faker(topLangsApi, q);
    const b = await faker(topLangsApi, q);

    expect(netCalls()).toBe(1);
    expect(a).toBe(b);
  });

  it("dedupes 10 concurrent identical requests into 1 upstream call", async () => {
    const q = { username: uniq("c") };
    const rs = await Promise.all(Array.from({ length: 10 }, () => faker(statsApi, q)));

    expect(netCalls()).toBe(1);
    rs.forEach((r) => expect(r).toBe(rs[0]));
  });

  it("render-only params reuse cached data but produce different SVGs", async () => {
    const u = uniq("c");
    const a = await faker(topLangsApi, { username: u, theme: "dark" });
    const b = await faker(topLangsApi, { username: u, theme: "radical" });

    expect(netCalls()).toBe(1);
    expect(a).not.toBe(b);
  });

  it("every render param busts the svg cache without refetching", async () => {
    const username = uniq("c");
    const variants = [
      { hide_border: "true" }, { hide_title: "true" }, { show_icons: "true" },
      { text_bold: "false" }, { card_width: "500" }, { border_radius: "10" },
      { title_color: "f00" }, { icon_color: "0f0" }, { text_color: "00f" },
      { bg_color: "fff" }, { border_color: "000" }, { custom_title: "Hi" },
      { rank_icon: "percentile" }, { number_format: "long" }, { hide_rank: "true" },
      { disable_animations: "true" }, { line_height: "30" }, { hide: "issues" },
    ];

    const seen = new Map([[await faker(statsApi, { username }), "base"]]);
    for (const v of variants) {
      const key = Object.keys(v)[0];
      const out = await faker(statsApi, { username, ...v });
      expect(isSvg(out)).toBe(true);
      expect(seen.has(out)).toBe(false); // collision => svg cache key too coarse
      seen.set(out, key);
    }

    expect(netCalls()).toBe(1);
  });
});

describe("Safety", () => {
  it("returns an SVG from every endpoint on the happy path", async () => {
    const u = uniq("h");
    const outs = [
      await faker(statsApi, { username: u }),
      await faker(topLangsApi, { username: u }),
      await faker(pinApi, { username: u, repo: "repoA" }),
      await faker(gistApi, { id: u }),
      await faker(wakatimeApi, { username: u }),
      await faker(streakApi, { username: u }),
    ];

    outs.forEach((o) => expect(isSvg(o)).toBe(true));
  });

  it("renders an error card instead of crashing when username is missing", async () => {
    expect(isErrorCard(await faker(streakApi, {}))).toBe(true);
  });

  it("handles repeated array query params (?hide=a&hide=b)", async () => {
    const out = await faker(statsApi, { username: uniq("a"), hide: ["issues", "prs"] });
    expect(isSvg(out)).toBe(true);
  });

  it("short-circuits blacklisted usernames without hitting the network", async () => {
    expect(isErrorCard(await faker(statsApi, { username: "renovate-bot" }))).toBe(true);
    expect(netCalls()).toBe(0);
  });

  it("short-circuits blacklisted usernames on the streak card", async () => {
    const out = await faker(streakApi, { username: "renovate-bot" });
    expect(out).toContain("This username is blacklisted");
    expect(netCalls()).toBe(0);
  });

  it("passes icon_color through the streak endpoint", async () => {
    const out = await faker(streakApi, { username: uniq("ic"), icon_color: "00ff00" });
    expect(out).toContain("stroke: #00ff00");
  });

  it("survives a repeated icon_color on the streak card", async () => {
    const out = await faker(streakApi, {
      username: uniq("ir"),
      icon_color: ["00ff00", "ff0000"],
    });
    expect(isSvg(out)).toBe(true);
    expect(isErrorCard(out)).toBe(false);
  });

  it("returns an error card for invalid exclude_days on the streak card", async () => {
    const out = await faker(streakApi, {
      username: uniq("excl"),
      exclude_days: "Saturday",
    });
    expect(out).toContain("Invalid `exclude_days` parameter");
    expect(netCalls()).toBe(0);
  });

  it("short-circuits blacklisted usernames on the wakatime card", async () => {
    const out = await faker(wakatimeApi, { username: "renovate-bot" });
    expect(out).toContain("This username is blacklisted");
    expect(netCalls()).toBe(0);
  });

  it("does not poison the cache with a failed fetch", async () => {
    const u = uniq("flaky");
    mock.reset();
    mock.onGet(/\/api\/v1\/users\/.+\/stats/).networkErrorOnce();
    mock.onGet(/\/api\/v1\/users\/.+\/stats/).reply((config) => [
      200,
      wakaTimeData(new URL(config.url).host),
    ]);

    await faker(wakatimeApi, { username: u }); // fails
    const second = await faker(wakatimeApi, { username: u }); // must retry

    expect(isSvg(second)).toBe(true);
    expect(isErrorCard(second)).toBe(false);
  });
});

describe("Streak PAT rotation", () => {
  it("advances the token across requests (tokenIndex is module-scoped)", async () => {
    process.env.PAT_1 = "tok-A";
    process.env.PAT_2 = "tok-B";

    await faker(streakApi, { username: uniq("rot") });
    await faker(streakApi, { username: uniq("rot") });

    const auths = new Set(
      mock.history.post.map((c) => c.headers?.Authorization || ""),
    );

    delete process.env.PAT_2;
    process.env.PAT_1 = "test-token-1";

    expect(auths.size).toBeGreaterThanOrEqual(2);
  });
});

describe("Streak options share one data fetch", () => {
  it("different locale, exclude_days and timezone fetch GitHub once and render different SVGs", async () => {
    const username = uniq("opts");
    const base = await faker(streakApi, { username });
    const calls = netCalls();
    const variants = [{ locale: "fr" }, { locale: "de" }, { exclude_days: "Mon" }];
    const seen = new Set([base]);
    for (const v of variants) {
      const out = await faker(streakApi, { username, ...v });
      expect(isSvg(out)).toBe(true);
      expect(isErrorCard(out)).toBe(false);
      expect(seen.has(out)).toBe(false);
      seen.add(out);
    }
    // the fixture streak ended long ago, so the time zone only changes the cache key, not the SVG
    expect(isSvg(await faker(streakApi, { username, timezone: "Asia/Kolkata" }))).toBe(true);
    expect(netCalls()).toBe(calls);
  });

  it("renders an error card (no throw) for a repeated locale parameter", async () => {
    const out = await faker(streakApi, { username: uniq("loc"), locale: ["fr", "de"] });
    expect(out).toContain("Language not found");
    expect(netCalls()).toBe(0);
  });

  it.each(["Infinity", "-5", "abc"])("falls back to rx=4.5 for border_radius=%s", async (border_radius) => {
    const out = await faker(streakApi, { username: uniq("br"), border_radius });
    expect(out).toContain('rx="4.5"');
  });

  it("renders every option together without leftovers", async () => {
    const out = await faker(streakApi, {
      username: uniq("all"),
      theme: "dark",
      locale: "fr",
      timezone: "Asia/Kolkata",
      exclude_days: "Sat,Sun",
      border_radius: "8",
      disable_animations: "true",
      hide_border: "true",
    });
    expect(isSvg(out)).toBe(true);
    expect(isErrorCard(out)).toBe(false);
    for (const bad of ["orange", "undefined", "NaN", "animation:", "@keyframes"]) {
      expect(out).not.toContain(bad);
    }
    expect(out).not.toMatch(/opacity:\s*0(?:\s|;|")/);
    expect(out).toContain("Série actuelle");
    expect(out).toContain("Excluding Sat, Sun");
  });

  it("formats dates in the requested locale", async () => {
    const out = await faker(streakApi, { username: uniq("fr"), locale: "fr" });
    expect(out).toContain("1 janv. 2024 - Présent");
  });
});

describe("Streak validation errors are cached like other bad params", () => {
  it.each([
    { timezone: "Not/AZone" },
    { exclude_days: "Saturday" },
    { locale: "xx" },
    { locale: ["fr", "de"] },
  ])("sets a one-day Cache-Control for %j", async (q) => {
    const res = { setHeader: jest.fn(), send: jest.fn() };
    await streakApi({ query: { username: uniq("cc"), ...q } }, res);
    expect(isErrorCard(res.send.mock.calls[0][0])).toBe(true);
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", expect.stringContaining("s-maxage=86400"));
  });
});

describe("Colour params cannot inject markup or crash the handler", () => {
  const payload = "><script>alert(1)</script>,fff,000";
  const endpoints = [
    [statsApi, {}],
    [streakApi, {}],
    [topLangsApi, {}],
    [pinApi, { repo: "repoA" }],
  ];

  it.each(endpoints.map((e, i) => [i, ...e]))("endpoint %i drops a script payload in bg_color", async (_i, api, extra) => {
    for (const key of ["bg_color", "title_color", "text_color", "border_color"]) {
      const out = await faker(api, { username: uniq("xss"), ...extra, [key]: payload });
      expect(out).not.toContain("<script");
    }
  });

  it("the error card drops a script payload too", async () => {
    const out = await faker(streakApi, { bg_color: payload, title_color: payload });
    expect(isErrorCard(out)).toBe(true);
    expect(out).not.toContain("<script");
  });

  it.each(endpoints.map((e, i) => [i, ...e]))("endpoint %i survives repeated and gradient-shaped colours", async (_i, api, extra) => {
    for (const q of [
      { bg_color: ["fff", "000"], title_color: ["fff", "000"], text_color: ["fff", "000"], border_color: ["fff", "000"] },
      { title_color: "35,fff,000", text_color: "x,fff,000", border_color: "35,fff,000" },
    ]) {
      const out = await faker(api, { username: uniq("rep"), ...extra, ...q });
      expect(isSvg(out)).toBe(true);
      expect(isErrorCard(out)).toBe(false);
    }
  });

  it("keeps a valid gradient background", async () => {
    const out = await faker(statsApi, { username: uniq("g"), bg_color: "35,4158d0,c850c0,ffcc70" });
    expect(out).toContain('gradientTransform="rotate(35)"');
  });

  it("streak ignores a gradient-shaped ring_color and unknown theme names like constructor", async () => {
    const out = await faker(streakApi, { username: uniq("rc"), ring_color: "x,fff,000", theme: "constructor" });
    expect(isErrorCard(out)).toBe(false);
    expect(out).toContain("stroke: orange");
  });

describe("Repeated locale", () => {
  it.each([
    ["stats", () => statsApi],
    ["top-langs", () => topLangsApi],
    ["pin", () => pinApi],
    ["gist", () => gistApi],
    ["wakatime", () => wakatimeApi],
  ])("shows an error card instead of throwing on %s", async (_, api) => {
    const out = await faker(api(), {
      username: uniq("loc"),
      repo: "r",
      id: "1",
      locale: ["fr", "de"],
    });
    expect(out).toMatch(/(Language|Locale) not found/);
  });
});
});
