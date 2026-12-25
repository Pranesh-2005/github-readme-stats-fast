import "@testing-library/jest-dom";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { fetchTopLanguages } from "../src/fetchers/top-languages.js";
import { expect, it, describe, afterEach } from "@jest/globals";

const mock = new MockAdapter(axios);

afterEach(() => {
  mock.reset();
});

const data_langs = {
  data: {
    user: {
      repositories: {
        nodes: [
          {
            name: "test-repo-1",
            languages: {
              edges: [{ size: 100, node: { color: "#0f0", name: "HTML" } }],
            },
          },
          {
            name: "test-repo-2",
            languages: {
              edges: [{ size: 100, node: { color: "#0f0", name: "HTML" } }],
            },
          },
          {
            name: "test-repo-3",
            languages: {
              edges: [
                { size: 100, node: { color: "#0ff", name: "javascript" } },
              ],
            },
          },
          {
            name: "test-repo-4",
            languages: {
              edges: [
                { size: 100, node: { color: "#0ff", name: "javascript" } },
              ],
            },
          },
        ],
      },
    },
  },
};

const error = {
  errors: [
    {
      type: "NOT_FOUND",
      path: ["user"],
      locations: [],
      message: "Could not resolve to a User with the login of 'noname'.",
    },
  ],
};

describe("FetchTopLanguages", () => {
  it("should fetch correct language data while using the new calculation", async () => {
    mock.onPost("https://api.github.com/graphql").reply(200, data_langs);

    let repo = await fetchTopLanguages("anuraghazra", [], 0.5, 0.5);
    expect(repo).toStrictEqual({
      HTML: {
        color: "#0f0",
        count: 2,
        name: "HTML",
        size: 20.000000000000004,
      },
      javascript: {
        color: "#0ff",
        count: 2,
        name: "javascript",
        size: 20.000000000000004,
      },
    });
  });

  it("should fetch correct language data while excluding the 'test-repo-1' repository", async () => {
    mock.onPost("https://api.github.com/graphql").reply(200, data_langs);

    let repo = await fetchTopLanguages("anuraghazra", ["test-repo-1"]);
    expect(repo).toStrictEqual({
      HTML: {
        color: "#0f0",
        count: 1,
        name: "HTML",
        size: 100,
      },
      javascript: {
        color: "#0ff",
        count: 2,
        name: "javascript",
        size: 200,
      },
    });
  });

  it("should fetch correct language data while using the old calculation", async () => {
    mock.onPost("https://api.github.com/graphql").reply(200, data_langs);

    let repo = await fetchTopLanguages("anuraghazra", [], 1, 0);
    expect(repo).toStrictEqual({
      HTML: {
        color: "#0f0",
        count: 2,
        name: "HTML",
        size: 200,
      },
      javascript: {
        color: "#0ff",
        count: 2,
        name: "javascript",
        size: 200,
      },
    });
  });

  it("should rank languages by the number of repositories they appear in", async () => {
    mock.onPost("https://api.github.com/graphql").reply(200, data_langs);

    let repo = await fetchTopLanguages("anuraghazra", [], 0, 1);
    expect(repo).toStrictEqual({
      HTML: {
        color: "#0f0",
        count: 2,
        name: "HTML",
        size: 2,
      },
      javascript: {
        color: "#0ff",
        count: 2,
        name: "javascript",
        size: 2,
      },
    });
  });

  it("should throw specific error when user not found", async () => {
    mock.onPost("https://api.github.com/graphql").reply(200, error);

    await expect(fetchTopLanguages("anuraghazra")).rejects.toThrow(
      "Could not resolve to a User with the login of 'noname'.",
    );
  });

  it("should throw other errors with their message", async () => {
    mock.onPost("https://api.github.com/graphql").reply(200, {
      errors: [{ message: "Some test GraphQL error" }],
    });

    await expect(fetchTopLanguages("anuraghazra")).rejects.toThrow(
      "Some test GraphQL error",
    );
  });

  it("should throw error with specific message when error does not contain message property", async () => {
    mock.onPost("https://api.github.com/graphql").reply(200, {
      errors: [{ type: "TEST" }],
    });

    await expect(fetchTopLanguages("anuraghazra")).rejects.toThrow(
      "Something went wrong while trying to retrieve the language data using the GraphQL API.",
    );
  });
});

describe("FetchTopLanguages repo count", () => {
  it("should count repositories per language when count_weight is used", async () => {
    const edge = (name) => ({ size: 100, node: { color: "#0f0", name } });
    mock.onPost("https://api.github.com/graphql").reply(200, {
      data: {
        user: {
          repositories: {
            nodes: [
              { name: "r1", languages: { edges: [edge("A"), edge("B")] } },
              { name: "r2", languages: { edges: [edge("B"), edge("A")] } },
              { name: "r3", languages: { edges: [edge("A")] } },
            ],
          },
        },
      },
    });

    const repo = await fetchTopLanguages("anuraghazra", [], 0, 1);

    expect(repo.A.size).toBe(3);
    expect(repo.B.size).toBe(2);
  });

  const page = (name, size, hasNextPage) => ({
    data: {
      user: {
        repositories: {
          nodes: [
            {
              name: `repo-${name}`,
              languages: {
                edges: [{ size, node: { color: "#0f0", name } }],
              },
            },
          ],
          pageInfo: { hasNextPage, endCursor: `after-${name}` },
        },
      },
    },
  });

  it("should count repositories beyond the first page", async () => {
    mock
      .onPost("https://api.github.com/graphql")
      .replyOnce(200, page("HTML", 100, true))
      .onPost("https://api.github.com/graphql")
      .replyOnce(200, page("Python", 300, false));

    const langs = await fetchTopLanguages("anuraghazra");
    expect(Object.keys(langs)).toStrictEqual(["Python", "HTML"]);
    expect(
      mock.history.post.map((req) => JSON.parse(req.data).variables.after),
    ).toStrictEqual([null, "after-HTML"]);
  });

  it("should fail instead of returning partial data when a later page fails", async () => {
    mock
      .onPost("https://api.github.com/graphql")
      .replyOnce(200, page("HTML", 100, true))
      .onPost("https://api.github.com/graphql")
      .replyOnce(200, { errors: [{ type: "SOME_ERROR", message: "boom" }] });

    await expect(fetchTopLanguages("anuraghazra")).rejects.toThrow("boom");
  });

  it("should stop after 2 pages", async () => {
    mock
      .onPost("https://api.github.com/graphql")
      .reply(200, page("HTML", 1, true));

    const langs = await fetchTopLanguages("anuraghazra");
    expect(langs.HTML.count).toBe(2);
    expect(mock.history.post).toHaveLength(2);
  });
});
