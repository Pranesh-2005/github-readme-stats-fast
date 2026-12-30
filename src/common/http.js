// node:https instead of axios or fetch: loading either one was a large part of a
// cold start's CPU. Keeps the axios shape the callers rely on: resolves to
// { data, status, statusText }, rejects on non-2xx with `err.response`.
// The error never carries the request, so logging it can't leak a token.
import nodeHttp from "node:http";
import nodeHttps from "node:https";

/**
 * One request over node:https, which reuses idle connections by default.
 *
 * @param {string} url Request URL.
 * @param {{ method?: string, headers?: Record<string, string>, body?: string, timeout?: number, maxRedirects?: number }} options Request options; `timeout` (ms) covers the whole exchange, redirects included.
 * @returns {Promise<{ ok: boolean, status: number, statusText: string, text: string }>} Raw response.
 */
// Node closes idle connections after 5s, but a warm instance's next card usually
// comes 5-60s later, so most requests paid for a new TLS handshake (~5-10ms CPU).
// Axiom keeps idle connections for 90s+; GitHub closes its side sooner, and Node then
// drops that socket from the pool by itself.
const httpsAgent = new nodeHttps.Agent({ keepAlive: true, timeout: 60_000 });

const send = (
  url,
  { method = "GET", headers, body, timeout, maxRedirects = 5 } = {},
) => {
  const signal = timeout ? AbortSignal.timeout(timeout) : undefined;
  const attempt = (target, sentHeaders, redirects, retried) =>
    new Promise((resolve, reject) => {
      const { request } = target.startsWith("http:") ? nodeHttp : nodeHttps;
      const req = request(
        target,
        {
          method,
          // GitHub rejects requests without a User-Agent.
          headers: { "User-Agent": "github-readme-stats-fast", ...sentHeaders },
          signal,
          ...(target.startsWith("http:") ? {} : { agent: httpsAgent }),
        },
        (res) => {
          const { statusCode: status, statusMessage: statusText } = res;
          const { location } = res.headers;
          if (method === "GET" && status >= 300 && status < 400 && location) {
            res.resume();
            if (!redirects) return reject(new Error("Too many redirects"));
            try {
              const next = new URL(location, target);
              // Never hand our headers (tokens) to another origin.
              const same = next.origin === new URL(target).origin;
              resolve(
                attempt(next.href, same ? sentHeaders : {}, redirects - 1),
              );
            } catch (err) {
              reject(err);
            }
            return;
          }
          let text = "";
          res.setEncoding("utf8");
          res.on("data", (chunk) => (text += chunk));
          res.on("error", reject);
          res.on("end", () =>
            resolve({
              ok: status >= 200 && status < 300,
              status,
              statusText,
              text,
            }),
          );
        },
      );
      req.on("error", (err) => {
        // The server closed an idle connection just as we reused it: try once more.
        if (!retried && req.reusedSocket && err.code === "ECONNRESET") {
          resolve(attempt(target, sentHeaders, redirects, true));
        } else {
          reject(err);
        }
      });
      req.end(body);
    });
  return attempt(url, headers, maxRedirects, false);
};

// An object so tests can replace `send`.
export const transport = { send };

/**
 * @param {string} url Request URL.
 * @param {{ method?: string, headers?: Record<string, string>, data?: any, timeout?: number, maxRedirects?: number }} options Request options; `data` is sent as JSON, `timeout` is in ms.
 * @returns {Promise<{ data: any, status: number, statusText: string }>} Parsed response.
 */
export const http = async (
  url,
  { method = "GET", headers, data, timeout, maxRedirects } = {},
) => {
  const res = await transport.send(url, {
    method,
    headers:
      data === undefined
        ? headers
        : { "Content-Type": "application/json", ...headers },
    body: data === undefined ? undefined : JSON.stringify(data),
    timeout,
    maxRedirects,
  });
  let body = res.text;
  try {
    body = JSON.parse(res.text);
  } catch {
    // An error page (HTML 502) keeps its text, like axios. But GitHub can also
    // answer 200 with an empty body when a query times out: that is a failure.
    if (res.ok) throw new Error("Empty or invalid response");
  }
  const response = {
    data: body,
    status: res.status,
    statusText: res.statusText,
  };
  if (!res.ok) {
    throw Object.assign(
      new Error(`Request failed with status code ${res.status}`),
      { response },
    );
  }
  return response;
};
