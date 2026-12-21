import { describe, it, expect } from "@jest/globals";
import { renderStreakCard } from "../src/cards/streak-card.js";
import { availableLocales, streakCardLocales } from "../src/translations.js";

const sampleStreak = {
  currentStreak: 5,
  longestStreak: 10,
  totalContributions: 120,
  firstContribution: "Jan 1, 2025",
  currentStreakStart: "Jun 10, 2026",
  currentStreakEnd: "Jun 15",
  longestStreakStart: "Feb 1, 2026",
  longestStreakEnd: "Feb 10",
};

const accentStreak = {
  currentStreak: 3,
  longestStreak: 5,
  totalContributions: 8,
  currentStreakStart: "2026-06-13",
  currentStreakEnd: "2026-06-15",
  longestStreakStart: "2026-06-11",
  longestStreakEnd: "2026-06-15",
  firstContribution: "2020-01-01",
};

const render = (options) => renderStreakCard("octocat", accentStreak, options);

describe("renderStreakCard", () => {
  it("defaults rx to 4.5 when border_radius is not provided", () => {
    const svg = renderStreakCard("octocat", sampleStreak, { theme: "default" });
    expect(svg).toContain('rx="4.5"');
  });

  it("uses custom border_radius for rx including 0", () => {
    const svgCustom = renderStreakCard("octocat", sampleStreak, {
      theme: "default",
      border_radius: "12",
    });
    expect(svgCustom).toContain('rx="12"');

    const svgZero = renderStreakCard("octocat", sampleStreak, {
      theme: "default",
      border_radius: 0,
    });
    expect(svgZero).toContain('rx="0"');
  });
});

describe("renderStreakCard disable_animations", () => {
  it("renders animations by default", () => {
    const svg = renderStreakCard("octocat", sampleStreak, { theme: "default" });
    expect(svg).toContain("animation:");
    expect(svg).toContain("@keyframes fadein");
  });

  it("drops animations and sets full opacity when disable_animations is true", () => {
    const svg = renderStreakCard("octocat", sampleStreak, {
      theme: "default",
      disable_animations: true,
    });
    expect(svg).not.toContain("animation:");
    expect(svg).not.toContain("@keyframes");
    expect(svg).not.toMatch(/(?:^|[;\s])opacity:\s*0(?:\s|;|$)/);
    expect(svg).toContain("opacity: 1");
  });
});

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
    expect(svg).toMatch(/class="label"\s+style="fill: #ff0000"/);
    expect(svg).not.toContain("orange");
  });

  it("accepts icon_color and keeps the precedence of ring_color", () => {
    expect(render({ icon_color: "00ff00" })).toContain("stroke: #00ff00");
    expect(render({ icon_color: "00ff00", ring_color: "ff0000" })).toContain(
      "stroke: #ff0000",
    );
  });

  it("ignores an array from a repeated query parameter", () => {
    expect(render({ ring_color: ["ff0000", "00ff00"] })).toContain(
      "stroke: orange",
    );
  });

  it("keeps orange for an unknown theme name", () => {
    expect(render({ theme: "does-not-exist" })).toContain("stroke: orange");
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

const mockStreak = {
  currentStreak: 5,
  longestStreak: 12,
  totalContributions: 340,
  currentStreakStart: "May 1, 2025",
  currentStreakEnd: "May 5",
  longestStreakStart: "Jan 1, 2025",
  longestStreakEnd: "Jan 12",
  firstContribution: "Jan 1, 2024",
};

describe("renderStreakCard locale", () => {
  it("should render default English labels when locale is omitted", () => {
    const svg = renderStreakCard("octocat", mockStreak, { theme: "default" });
    expect(svg).toContain("Total Contributions");
    expect(svg).toContain("Current Streak");
    expect(svg).toContain("Longest Streak");
    expect(svg).toContain("Jan 1, 2024 - Present");
  });

  it("should translate labels when a supported locale is passed", () => {
    const svg = renderStreakCard("octocat", mockStreak, {
      theme: "default",
      locale: "fr",
    });
    expect(svg).toContain("Contributions totales");
    expect(svg).toContain("Série actuelle");
    expect(svg).toContain("Plus longue série");
    expect(svg).toContain("Jan 1, 2024 - Présent");
  });

  it("should support all available locales in streakCardLocales", () => {
    for (const locale of availableLocales) {
      expect(streakCardLocales["streakcard.totalcontributions"][locale]).toBeTruthy();
      expect(streakCardLocales["streakcard.currentstreak"][locale]).toBeTruthy();
      expect(streakCardLocales["streakcard.longeststreak"][locale]).toBeTruthy();
      expect(streakCardLocales["streakcard.present"][locale]).toBeTruthy();
    }
  });
});
