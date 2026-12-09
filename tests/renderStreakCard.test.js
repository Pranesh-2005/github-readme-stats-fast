import { describe, expect, it } from "@jest/globals";
import { renderStreakCard } from "../src/cards/streak-card.js";

const streak = {
  currentStreak: 2,
  longestStreak: 2,
  totalContributions: 4,
  firstContribution: "Jun 1, 2026",
  currentStreakStart: "Jun 12, 2026",
  currentStreakEnd: "Jun 15",
  longestStreakStart: "Jun 12, 2026",
  longestStreakEnd: "Jun 15",
};

describe("renderStreakCard exclude_days", () => {
  it("notes the excluded days on the card", () => {
    const svg = renderStreakCard("someone", streak, {
      theme: "default",
      exclude_days: ["Sat", "Sun"],
    });

    expect(svg).toContain("Excluding Sat, Sun");
  });

  it("omits the note when no day is excluded", () => {
    const svg = renderStreakCard("someone", streak, { theme: "default" });

    expect(svg).not.toContain("Excluding");
  });
});
