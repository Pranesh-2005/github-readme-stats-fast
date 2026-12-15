/**
 * Global test setup.
 *
 * Two things make the ported upstream tests non-hermetic in this fork:
 *
 * 1. `.env` can be loaded by a test (pat-info), and a local CACHE_SECONDS
 *    overrides every computed Cache-Control value. CI has no .env, a dev
 *    machine usually does — so tests would pass or fail depending on whose
 *    machine they run on. Drop it.
 *
 * 2. This fork adds process-global caches (microCache for fetched data,
 *    svgCache for rendered SVGs). Upstream's tests all use the same
 *    username, so without a reset the second test in a file is served the
 *    first one's cached result — error-path tests in particular never see
 *    their error. Clear both before every test.
 *
 * The app uses node:https; tests mock HTTP with axios-mock-adapter. Route
 * requests through axios here so those mocks keep working.
 */
import { beforeEach } from "@jest/globals";
import axios from "axios";
import { transport } from "../src/common/http.js";
import { microCacheStore } from "../src/common/microCache.js";
import { svgCache } from "../src/common/svgCache.js";

transport.send = async (url, { method = "GET", headers, body } = {}) => {
  const res = await axios({
    url,
    method,
    headers,
    data: body,
    validateStatus: () => true,
  });
  return {
    ok: res.status >= 200 && res.status < 300,
    status: res.status,
    statusText: res.statusText,
    text:
      typeof res.data === "string" ? res.data : JSON.stringify(res.data ?? ""),
  };
};

beforeEach(() => {
  // Deleted per-test, not once: a test file may load .env after this file runs.
  delete process.env.CACHE_SECONDS;

  microCacheStore.clear();
  svgCache.clear();
});
