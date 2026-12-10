import { describe, it, expect } from "@jest/globals";
import { evaluate } from "../scripts/traffic-alert.mjs";

// 7 days of normal hours, then the hour under test
const normal = Array.from({ length: 171 }, (_, i) => ({
  date: `h${i}`,
  total: 1000,
  hits: 400,
  fn: 500,
  norun: 100,
}));
const run = (last) => evaluate([...normal, { date: "last", ...last }]);

describe("traffic-alert evaluate()", () => {
  it("stays quiet on a normal hour", () => {
    expect(run({ total: 1100, hits: 450, fn: 550, norun: 100 }).status).toBe("ok");
  });

  it("flags a cache-hit bot: hits jump, function runs flat", () => {
    const r = run({ total: 3400, hits: 2900, fn: 450, norun: 50 });
    expect(r.status).toBe("alert");
    expect(r.reasons[0]).toMatch(/likely one client/);
  });

  it("flags misses without a run (denied client retrying, redirect loop)", () => {
    const r = run({ total: 8700, hits: 300, fn: 550, norun: 7800 });
    expect(r.reasons.some((x) => /Misses without a function run/.test(x))).toBe(true);
  });

  it("flags a 24h total above the 1M/month pace", () => {
    const busy = Array.from({ length: 24 }, () => ({ date: "x", total: 1500, hits: 900, fn: 500, norun: 100 }));
    const r = evaluate([...normal, ...busy]);
    expect(r.reasons.some((x) => /monthly limit/.test(x))).toBe(true);
  });

  it("handles empty input", () => {
    expect(evaluate([]).status).toBe("ok");
  });
});
