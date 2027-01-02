import { track } from "../src/common/analytics.js";
import { renderStatsCard } from "../src/cards/stats.js";
import { blacklist } from "../src/common/blacklist.js";
import {
  clampValue,
  CONSTANTS,
  parseArray,
  parseBoolean,
  renderError,
  assertValidGithubParams,
  CustomError,
  errorCacheControl,
} from "../src/common/utils.js";
import { svgCacheGetOrSet } from "../src/common/svgCache.js";
import { normalizeParams } from "../src/common/normalizeparam.js";
import { fetchStats } from "../src/fetchers/stats.js";
import { isLocaleAvailable } from "../src/translations.js";
import { microCache } from "../src/common/microCache.js";
export default track("stats", async (req, res) => {
  const {
    username,
    hide,
    hide_title,
    hide_border,
    card_width,
    hide_rank,
    show_icons,
    include_all_commits,
    line_height,
    title_color,
    ring_color,
    icon_color,
    text_color,
    text_bold,
    bg_color,
    theme,
    cache_seconds,
    exclude_repo,
    custom_title,
    locale,
    disable_animations,
    border_radius,
    number_format,
    border_color,
    rank_icon,
    show,
    git_domain,
  } = req.query;
  res.setHeader("Content-Type", "image/svg+xml");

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

  if (locale && !isLocaleAvailable(locale)) {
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
    if (git_domain) {
      throw new CustomError(
        "The stats card doesn't support git_domain yet",
        CustomError.INVALID_PARAM,
      );
    }
    assertValidGithubParams({ username });
    const showStats = parseArray(show);
    // Data key must cover every arg fetchStats receives, incl. `show`
    const dataKey = `stats:${username}:${include_all_commits}:${exclude_repo}:${showStats.join(",")}`;
    const stats = await microCache(
      dataKey,
      () =>
        fetchStats(
          username,
          parseBoolean(include_all_commits),
          parseArray(exclude_repo),
          showStats.includes("prs_merged") ||
            showStats.includes("prs_merged_percentage"),
          showStats.includes("discussions_started"),
          showStats.includes("discussions_answered")
        )
    );

    let cacheSeconds = clampValue(
      parseInt(cache_seconds || CONSTANTS.CARD_CACHE_SECONDS, 10),
      CONSTANTS.TWELVE_HOURS,
      CONSTANTS.TWO_DAY,
    );
    // ponytail: env may only raise the TTL, never drop below the clamped floor
    cacheSeconds = Math.max(cacheSeconds, parseInt(process.env.CACHE_SECONDS, 10) || 0);

    // A card without "Contributed to" is retried sooner than a complete one.
    if (stats.contributedTo === null) {
      cacheSeconds = 4 * 60 * 60;
    }

    res.setHeader(
      "Cache-Control",
      `max-age=${cacheSeconds}, s-maxage=${cacheSeconds}, stale-while-revalidate=${CONSTANTS.ONE_DAY}`,
    );

      // Normalize all visual params (Layer 4)
  const normalizedParams = normalizeParams({
    hide,
    hide_title,
    hide_border,
    card_width,
    hide_rank,
    show_icons,
    include_all_commits,
    line_height,
    title_color,
    ring_color,
    icon_color,
    text_color,
    text_bold,
    bg_color,
    theme,
    custom_title,
    locale,
    disable_animations,
    border_radius,
    number_format,
    border_color,
    rank_icon,
    show,
  });

  // Stable SVG cache key (Layer 3)
  const svgKey = `stats-svg:${dataKey}:${JSON.stringify(normalizedParams)}`;

  const svg = await svgCacheGetOrSet(svgKey, () =>
    renderStatsCard(stats, {
      hide: parseArray(hide),
      show_icons: parseBoolean(show_icons),
      hide_title: parseBoolean(hide_title),
      hide_border: parseBoolean(hide_border),
      card_width: parseInt(card_width, 10),
      hide_rank: parseBoolean(hide_rank),
      include_all_commits: parseBoolean(include_all_commits),
      line_height,
      title_color,
      ring_color,
      icon_color,
      text_color,
      text_bold: parseBoolean(text_bold),
      bg_color,
      theme,
      custom_title,
      border_radius,
      border_color,
      number_format,
      locale: locale ? locale.toLowerCase() : null,
      disable_animations: parseBoolean(disable_animations),
      rank_icon,
      show: parseArray(show),
    })
  );
  return res.send(svg);
  } catch (err) {
    res.setHeader("Cache-Control", errorCacheControl(err));
    return res.send(
      renderError(err.message, err.secondaryMessage, {
        title_color,
        text_color,
        bg_color,
        border_color,
        theme,
      }),
    );
  }
});
