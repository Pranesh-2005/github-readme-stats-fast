import { describe, expect, it } from "@jest/globals";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { http } from "../src/common/http.js";

const mock = new MockAdapter(axios);
const URL = "https://api.github.com/graphql";

describe("http", () => {
  it("returns parsed JSON on success", async () => {
    mock.onPost(URL).reply(200, { data: 1 });
    const res = await http(URL, { method: "POST", data: { q: 1 } });
    expect(res).toMatchObject({ data: { data: 1 }, status: 200 });
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ q: 1 });
  });

  it("throws with err.response and never carries the token", async () => {
    mock.onPost(URL).reply(502, "<html>Bad Gateway</html>");
    const err = await http(URL, {
      method: "POST",
      headers: { Authorization: "bearer SECRET" },
      data: {},
    }).catch((e) => e);
    expect(err.response).toMatchObject({
      status: 502,
      data: "<html>Bad Gateway</html>",
    });
    expect(JSON.stringify({ ...err }) + err.stack).not.toContain("SECRET");
  });
});
