// Native fetch instead of axios: loading axios was the largest part of a cold
// start's CPU. Keeps the axios shape the callers rely on: resolves to
// { data, status, statusText }, rejects on non-2xx with `err.response`.
// The error never carries the request, so logging it can't leak a token.

/**
 * @param {string} url Request URL.
 * @param {{ method?: string, headers?: Record<string, string>, data?: any, timeout?: number }} options Request options; `data` is sent as JSON, `timeout` is in ms.
 * @returns {Promise<{ data: any, status: number, statusText: string }>} Parsed response.
 */
export const http = async (url, { method = "GET", headers, data, timeout } = {}) => {
  const res = await fetch(url, {
    method,
    headers:
      data === undefined
        ? headers
        : { "Content-Type": "application/json", ...headers },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: timeout ? AbortSignal.timeout(timeout) : undefined,
  });
  const text = await res.text();
  let body = text;
  try {
    body = JSON.parse(text);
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
