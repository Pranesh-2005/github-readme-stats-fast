/**
 * @jest-environment node
 */
// The real node:http(s) transport against a local server. Other suites mock it.
import { afterAll, beforeAll, describe, expect, it, jest } from "@jest/globals";
import { createServer } from "node:http";

let http;
let server;
let other;
let base;
let otherBase;
const seen = [];

const listen = (handler) =>
  new Promise((resolve) => {
    const s = createServer(handler).listen(0, "127.0.0.1", () => resolve(s));
  });

const route = (req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    seen.push({ url: req.url, method: req.method, headers: req.headers, body });
    const json = (status, data) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(data));
    };
    if (req.url === "/ok") return json(200, { name: "héllo ✓" });
    if (req.url === "/502") return res.writeHead(502).end("<html>Bad</html>");
    if (req.url === "/empty") return res.writeHead(200).end();
    if (req.url === "/same")
      return res.writeHead(301, { location: "/ok" }).end();
    if (req.url === "/cross")
      return res.writeHead(302, { location: `${otherBase}/ok` }).end();
    if (req.url === "/loop")
      return res.writeHead(302, { location: "/loop" }).end();
    if (req.url === "/slow-body") return void res.writeHead(200).write("{");
    if (req.url === "/reset-once") {
      const tries = seen.filter((s) => s.url === "/reset-once").length;
      return tries === 1 ? req.socket.resetAndDestroy() : json(200, { tries });
    }
    if (req.url === "/reset") return req.socket.resetAndDestroy();
  });
};

beforeAll(async () => {
  jest.resetModules(); // a fresh copy: tests/_setup.js mocked the shared one
  ({ http } = await import("../src/common/http.js"));
  server = await listen(route);
  other = await listen(route);
  base = `http://127.0.0.1:${server.address().port}`;
  otherBase = `http://127.0.0.1:${other.address().port}`;
});

afterAll(() => {
  for (const s of [server, other]) {
    s.closeAllConnections();
    s.close();
  }
});

const last = () => seen[seen.length - 1];

describe("transport", () => {
  it("sends JSON with a User-Agent and reads UTF-8 JSON back", async () => {
    const res = await http(`${base}/ok`, {
      method: "POST",
      headers: { Authorization: "bearer T" },
      data: { q: "é" },
    });
    expect(res).toEqual({
      data: { name: "héllo ✓" },
      status: 200,
      statusText: "OK",
    });
    expect(JSON.parse(last().body)).toEqual({ q: "é" });
    expect(last().headers).toMatchObject({
      authorization: "bearer T",
      "content-type": "application/json",
      "user-agent": "github-readme-stats-fast",
    });
  });

  it("rejects non-2xx with the response, and an empty 200", async () => {
    await expect(http(`${base}/502`)).rejects.toMatchObject({
      response: { status: 502, data: "<html>Bad</html>" },
    });
    await expect(http(`${base}/empty`)).rejects.toThrow("Empty or invalid");
  });

  it("follows redirects, keeping headers only on the same origin", async () => {
    const headers = { Authorization: "bearer SECRET" };
    await http(`${base}/same`, { headers });
    expect(last().headers.authorization).toBe("bearer SECRET");
    const res = await http(`${base}/cross`, { headers });
    expect(res.status).toBe(200);
    expect(last().headers.authorization).toBeUndefined();
    await expect(http(`${base}/loop`)).rejects.toThrow("Too many redirects");
  });

  it("follows no redirect when maxRedirects is 0", async () => {
    await expect(http(`${base}/same`, { maxRedirects: 0 })).rejects.toThrow(
      "Too many redirects",
    );
    expect(last().url).toBe("/same");
  });

  it("times out even when the server stalls halfway through the body", async () => {
    const t = Date.now();
    await expect(http(`${base}/slow-body`, { timeout: 200 })).rejects.toThrow();
    expect(Date.now() - t).toBeLessThan(2000);
  });

  it("retries once when a reused connection was closed, then gives up", async () => {
    await http(`${base}/ok`); // leaves an idle connection to reuse
    await new Promise((r) => setTimeout(r, 20));
    const res = await http(`${base}/reset-once`, { method: "POST", data: {} });
    expect(res.data).toEqual({ tries: 2 });
    await expect(http(`${base}/reset`)).rejects.toThrow();
    expect(seen.filter((s) => s.url === "/reset").length).toBeLessThanOrEqual(
      2,
    );
  });
});
