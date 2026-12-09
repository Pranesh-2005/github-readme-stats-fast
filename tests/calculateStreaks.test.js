import { jest, describe, it, expect, beforeEach, afterEach } from "@jest/globals";
import {
  calculateStreaks,
  parseExcludeDays,
} from "../src/fetchers/streak-fetcher.js";

describe("calculateStreaks", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("returns zeros and empty strings when there are no contributions", () => {
    expect(calculateStreaks({})).toEqual({
      currentStreak: 0,
      longestStreak: 0,
      totalContributions: 0,
      firstContribution: "",
      currentStreakStart: "",
      currentStreakEnd: "",
      longestStreakStart: "",
      longestStreakEnd: "",
    });

    expect(
      calculateStreaks({
        "2026-06-14": 0,
        "2026-06-15": 0,
      }),
    ).toEqual({
      currentStreak: 0,
      longestStreak: 0,
      totalContributions: 0,
      firstContribution: "",
      currentStreakStart: "",
      currentStreakEnd: "",
      longestStreakStart: "",
      longestStreakEnd: "",
    });
  });

  it("counts a current streak that includes today", () => {
    const res = calculateStreaks({
      "2026-06-13": 2,
      "2026-06-14": 1,
      "2026-06-15": 4,
    });

    expect(res.currentStreak).toBe(3);
    expect(res.longestStreak).toBe(3);
    expect(res.totalContributions).toBe(7);
    expect(res.currentStreakStart).toBe("Jun 13, 2026");
    expect(res.currentStreakEnd).toBe("Jun 15");
  });

  it("counts a current streak that ended yesterday", () => {
    const res = calculateStreaks({
      "2026-06-12": 1,
      "2026-06-13": 3,
      "2026-06-14": 2,
    });

    expect(res.currentStreak).toBe(3);
    expect(res.longestStreak).toBe(3);
    expect(res.totalContributions).toBe(6);
    expect(res.currentStreakStart).toBe("Jun 12, 2026");
    expect(res.currentStreakEnd).toBe("Jun 14");
  });

  it("resets the current streak when there is a one-day gap before yesterday", () => {
    const res = calculateStreaks({
      "2026-06-11": 5,
      "2026-06-12": 5,
      "2026-06-13": 5,
    });

    expect(res.currentStreak).toBe(0);
    expect(res.longestStreak).toBe(3);
    expect(res.currentStreakStart).toBe("");
    expect(res.currentStreakEnd).toBe("");
    expect(res.longestStreakStart).toBe("Jun 11, 2026");
    expect(res.longestStreakEnd).toBe("Jun 13");
  });

  it("tracks a longest streak in an earlier year and across Dec 31 to Jan 1", () => {
    const res = calculateStreaks({
      "2024-12-30": 1,
      "2024-12-31": 2,
      "2025-01-01": 3,
      "2025-01-02": 1,
      "2026-06-15": 1,
    });

    expect(res.currentStreak).toBe(1);
    expect(res.longestStreak).toBe(4);
    expect(res.totalContributions).toBe(8);
    expect(res.longestStreakStart).toBe("Dec 30, 2024");
    expect(res.longestStreakEnd).toBe("Jan 2, 2025");
  });

  it("counts a streak that spans a weekend without exclude_days", () => {
    const res = calculateStreaks({
      "2026-06-12": 1,
      "2026-06-13": 1,
      "2026-06-14": 1,
      "2026-06-15": 1,
    });

    expect(res.currentStreak).toBe(4);
    expect(res.longestStreak).toBe(4);
  });

  it("excluded weekend days neither extend nor break a streak", () => {
    const res = calculateStreaks(
      {
        "2026-06-12": 1,
        "2026-06-13": 1,
        "2026-06-14": 1,
        "2026-06-15": 1,
      },
      ["Sat", "Sun"],
    );

    expect(res.currentStreak).toBe(2);
    expect(res.longestStreak).toBe(2);
    expect(res.currentStreakStart).toBe("Jun 12, 2026");
    expect(res.currentStreakEnd).toBe("Jun 15");
    expect(res.longestStreakStart).toBe("Jun 12, 2026");
    expect(res.longestStreakEnd).toBe("Jun 15");
  });

  it("a missing weekend does not break the streak when it is excluded", () => {
    const contributions = {
      "2026-06-12": 1,
      "2026-06-15": 1,
    };

    const without = calculateStreaks(contributions);
    expect(without.currentStreak).toBe(1);
    expect(without.longestStreak).toBe(1);

    const withExcluded = calculateStreaks(contributions, ["Sat", "Sun"]);
    expect(withExcluded.currentStreak).toBe(2);
    expect(withExcluded.longestStreak).toBe(2);
    expect(withExcluded.currentStreakStart).toBe("Jun 12, 2026");
    expect(withExcluded.currentStreakEnd).toBe("Jun 15");
  });

  it("a contribution only on excluded days does not create a streak", () => {
    const res = calculateStreaks(
      {
        "2026-06-13": 1,
        "2026-06-14": 1,
      },
      ["Sat", "Sun"],
    );

    expect(res.currentStreak).toBe(0);
    expect(res.longestStreak).toBe(0);
    expect(res.totalContributions).toBe(2);
    expect(res.currentStreakStart).toBe("");
    expect(res.longestStreakStart).toBe("");
  });

  it("keeps the current streak across an excluded day before today", () => {
    const res = calculateStreaks(
      {
        "2026-06-12": 1,
      },
      ["Sat", "Sun"],
    );

    // Today (Mon 15) has no contribution yet; Sat/Sun are excluded, so the
    // Friday contribution is still the current streak.
    expect(res.currentStreak).toBe(1);
    expect(res.currentStreakStart).toBe("Jun 12, 2026");
    expect(res.currentStreakEnd).toBe("Jun 12");
  });
});

describe("parseExcludeDays", () => {
  it("accepts case-insensitive names and removes duplicates", () => {
    expect(parseExcludeDays("sat, SUN, Sat")).toEqual(["Sat", "Sun"]);
  });

  it("returns an empty list for an empty value", () => {
    expect(parseExcludeDays(undefined)).toEqual([]);
    expect(parseExcludeDays("")).toEqual([]);
  });

  it("rejects unknown day names", () => {
    expect(() => parseExcludeDays("Funday")).toThrow(
      /Invalid `exclude_days`: Funday/,
    );
  });
});
