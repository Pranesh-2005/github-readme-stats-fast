import { jest, describe, it, expect, beforeEach, afterEach } from "@jest/globals";
import { calculateStreaks } from "../src/fetchers/streak-fetcher.js";
import { renderStreakCard } from "../src/cards/streak-card.js";
import { parseExcludeDays, isValidExcludeDays } from "../src/common/utils.js";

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

  it("breaks a streak across a weekend when exclude_days is not set", () => {
    // 2026-06-15 is Monday, 2026-06-12 is Friday
    const res = calculateStreaks({
      "2026-06-11": 1,
      "2026-06-12": 2,
      "2026-06-15": 3,
    });

    expect(res.currentStreak).toBe(1);
    expect(res.longestStreak).toBe(2);
  });

  it("preserves current and longest streaks across a weekend when exclude_days=Sat,Sun", () => {
    // 2026-06-15 is Monday; 2026-06-13 (Sat) and 2026-06-14 (Sun) are excluded
    const res = calculateStreaks(
      {
        "2026-06-11": 1,
        "2026-06-12": 2,
        "2026-06-15": 3,
      },
      "UTC",
      new Date("2026-06-15T12:00:00Z"),
      "Sat,Sun",
    );

    expect(res.currentStreak).toBe(3);
    expect(res.longestStreak).toBe(3);
    expect(res.totalContributions).toBe(6);
    expect(res.currentStreakStart).toBe("Jun 11, 2026");
    expect(res.currentStreakEnd).toBe("Jun 15");
    expect(res.longestStreakStart).toBe("Jun 11, 2026");
    expect(res.longestStreakEnd).toBe("Jun 15");
  });

  it("neither extends nor breaks a streak when contributions occur on excluded days", () => {
    const res = calculateStreaks(
      {
        "2026-06-12": 2,
        "2026-06-13": 5, // Sat (excluded)
        "2026-06-15": 3,
      },
      "UTC",
      new Date("2026-06-15T12:00:00Z"),
      "Sat,Sun",
    );

    expect(res.currentStreak).toBe(2);
    expect(res.longestStreak).toBe(2);
    expect(res.totalContributions).toBe(10);
  });

  it("works with timezone and exclude_days together", () => {
    // 2026-06-15T20:00:00Z is 2026-06-16 01:30 in Asia/Kolkata (Tuesday)
    // Friday Jun 12 + Monday Jun 15 with Sat,Sun excluded: still alive on Tuesday
    const now = new Date("2026-06-15T20:00:00Z");
    const res = calculateStreaks(
      {
        "2026-06-12": 2,
        "2026-06-15": 3,
      },
      "Asia/Kolkata",
      now,
      "Sat,Sun",
    );

    expect(res.currentStreak).toBe(2);
    expect(res.longestStreak).toBe(2);
  });

  it("validates and parses exclude_days tokens", () => {
    expect(isValidExcludeDays(undefined)).toBe(true);
    expect(isValidExcludeDays("")).toBe(true);
    expect(isValidExcludeDays("Sat,Sun")).toBe(true);
    expect(isValidExcludeDays("sat, sun")).toBe(true);
    expect(isValidExcludeDays(["Fri", "Sat"])).toBe(true);
    expect(isValidExcludeDays("Saturday")).toBe(false);
    expect(isValidExcludeDays("Sat,Invalid")).toBe(false);

    const parsed = parseExcludeDays("sat, sun, Sat");
    expect(parsed.excludedLabels).toEqual(["Sat", "Sun"]);
    expect(parsed.invalidTokens).toEqual([]);
  });

  it("renders Excluding note on streak card only when exclude_days is set", () => {
    const streak = calculateStreaks(
      {
        "2026-06-12": 2,
        "2026-06-15": 3,
      },
      "UTC",
      new Date("2026-06-15T12:00:00Z"),
      "Sat,Sun",
    );

    const svgWithExclude = renderStreakCard("octocat", streak, {
      theme: "default",
      exclude_days: "Sat,Sun",
    });
    expect(svgWithExclude).toContain("Excluding Sat, Sun");

    const svgWithoutExclude = renderStreakCard("octocat", streak, {
      theme: "default",
    });
    expect(svgWithoutExclude).not.toContain("Excluding");
  });
});
