import { describe, it, expect } from "@jest/globals";
import { renderStreakCard } from "../src/cards/streak-card.js";

const streak = {
  currentStreak: 3,
  longestStreak: 5,
  totalContributions: 8,
  currentStreakStart: "2026-06-13",
  currentStreakEnd: "2026-06-15",
  longestStreakStart: "2026-06-11",
  longestStreakEnd: "2026-06-15",
  firstContribution: "2020-01-01",
};

const render = (options) => renderStreakCard("octocat", streak, options);

describe("renderStreakCard accent color", () => {
  it("keeps the orange accent on the default theme", () => {
    const svg = render({});
    expect(svg).toContain("stroke: orange");
    expect(svg).toContain("fill: orange");
  });

  it("uses the theme icon color on a named theme", () => {
    const svg = render({ theme: "dark" });
    expect(svg).toContain("stroke: #79ff97");
    expect(svg).not.toContain("orange");
  });

  it("honours a valid ring_color override", () => {
    const svg = render({ ring_color: "ff0000" });
    expect(svg).toContain("stroke: #ff0000");
    expect(svg).toContain("fill: #ff0000");
    expect(svg).not.toContain("orange");
  });

  it("ignores an invalid ring_color and keeps the default accent", () => {
    const svg = render({ ring_color: "not-a-color" });
    expect(svg).toContain("stroke: orange");
  });

  it("ignores an invalid ring_color on a named theme", () => {
    const svg = render({ theme: "dark", ring_color: "not-a-color" });
    expect(svg).toContain("stroke: #79ff97");
  });
});
