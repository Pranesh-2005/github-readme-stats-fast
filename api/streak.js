import { track } from "../src/common/analytics.js";
import { renderStreakCard } from "../src/cards/streak-card.js";
import { blacklist } from "../src/common/blacklist.js";
import { renderError, parseBoolean, assertValidGithubParams, errorCacheControl, isValidExcludeDays } from "../src/common/utils.js";
import { svgCacheGetOrSet } from "../src/common/svgCache.js";
import { normalizeParams } from "../src/common/normalizeparam.js";
import { fetchContributions, calculateStreaks, isValidTimeZone } from "../src/fetchers/streak-fetcher.js";
import { microCache } from "../src/common/microCache.js";
import { isLocaleAvailable } from "../src/translations.js";

// Module scope so rotation survives across requests on a warm instance
let tokenIndex = 0;

function getNextToken() {
  const tokens = Object.keys(process.env)
    .filter((key) => key.startsWith("PAT_"))
    .map((key) => process.env[key])
    .filter(Boolean);

  if (tokens.length === 0) {
    return process.env.GITHUB_TOKEN;
  }

  const token = tokens[tokenIndex % tokens.length];
  tokenIndex++;
  return token;
}

export default track("streak", async (req, res) => {
  const {
    username,
    theme,
    hide_border,
    border_radius,
    disable_animations,
    title_color,
    text_color,
    bg_color,
    border_color,
    timezone = "UTC",
    ring_color,
    icon_color,
    exclude_days,
    locale,
  } = req.query;

  res.setHeader("Content-Type", "image/svg+xml");

  if (!username) {
    return res.send(
      renderError("Something went wrong", "Missing `username` parameter", {
        title_color,
        text_color,
        bg_color,
        border_color,
        theme,
      }),
    );
  }

  if (blacklist.includes(username)) {
    return res.send(
      renderError("Something went wrong", "This username is blacklisted", {
        title_color,
        text_color,
        bg_color,
        border_color,
        theme,
      }),
    );
  }

  if (!isValidTimeZone(timezone)) {
    return res.send(
      renderError("Something went wrong", "Invalid `timezone` parameter", {
        title_color,
        text_color,
        bg_color,
        border_color,
        theme,
      }),
    );
  }

  if (!isValidExcludeDays(exclude_days)) {
    return res.send(
      renderError("Something went wrong", "Invalid `exclude_days` parameter", {
        title_color,
        text_color,
        bg_color,
        border_color,
        theme,
      }),
    );
  }

  if (locale && (typeof locale !== "string" || !isLocaleAvailable(locale))) {
    return res.send(
      renderError("Something went wrong", "Language not found", {
        title_color,
        text_color,
        bg_color,
        border_color,
        theme,
      }),
    );
  }

  try {
    assertValidGithubParams({ username });
    const token = getNextToken();
    if (!token) {
      return res.send(
        renderError("Something went wrong", "GitHub token is not configured", {
          title_color,
          text_color,
          bg_color,
          border_color,
          theme,
        }),
      );
    }

    // The contributions are the same in every time zone, so fetch them once per user.
    const dataKey = `streak:${username}`;
    const contributions = await microCache(dataKey, () => fetchContributions(username, token));
    const normalizedLocale = locale ? locale.toLowerCase() : undefined;
    const streak = calculateStreaks(contributions, timezone, new Date(), exclude_days, normalizedLocale);

    // Streaks are pinned to a fixed 1 hour CDN cache; `cache_seconds` is
    // deliberately not honoured here.
    res.setHeader("Cache-Control", `max-age=${3600}, s-maxage=${3600}, stale-while-revalidate=${3600}`);

    const normalizedParams = normalizeParams({
      theme,
      hide_border,
      border_radius,
      disable_animations,
      title_color,
      text_color,
      bg_color,
      border_color,
      timezone,
      ring_color,
      icon_color,
      exclude_days,
      locale: normalizedLocale,
    });
    const svgKey = `streak-svg:${dataKey}:${JSON.stringify(normalizedParams)}`;
    const svg = await svgCacheGetOrSet(svgKey, () =>
      renderStreakCard(username, streak, {
        theme,
        hide_border: parseBoolean(hide_border),
        border_radius,
        disable_animations: parseBoolean(disable_animations),
        title_color,
        text_color,
        bg_color,
        border_color,
        ring_color,
        icon_color,
        exclude_days,
        locale: normalizedLocale,
      })
    );
    return res.send(svg);
  } catch (err) {
    res.setHeader("Cache-Control", errorCacheControl(err));
    return res.send(
      renderError(
        err.message || "Something went wrong",
        err.secondaryMessage,
        {
          title_color,
          text_color,
          bg_color,
          border_color,
          theme,
        },
      ),
    );
  }
});