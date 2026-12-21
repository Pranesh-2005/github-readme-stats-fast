import { request, CustomError, logger, parseExcludeDays } from "../common/utils.js";

/**
 * The `user` of a GraphQL reply. Any error means the data may be partial (a year
 * that timed out comes back null), so fail instead of showing a total that is too low.
 */
function userFrom(res) {
  const { data, errors } = res.data;
  if (errors?.[0]?.type === "NOT_FOUND")
    throw new CustomError("Could not fetch user.", CustomError.USER_NOT_FOUND);
  if (errors?.length || !data?.user)
    throw new CustomError("GitHub timed out or is busy", CustomError.GRAPHQL_ERROR);
  return data.user;
}

/**
 * Fetch all years the user has contributed.
 * @param {string} username
 * @param {string} token
 * @returns {Promise<number[]>}
 */
async function fetchContributionYears(username, token) {
  const query = `
    query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          contributionYears
        }
      }
    }
  `;
  const res = await request(
    { query, variables: { login: username } },
    { Authorization: `bearer ${token}` },
  );
  const user = userFrom(res);
  return user.contributionsCollection.contributionYears;
}

/**
 * Fetch contribution calendars for all years in a single GraphQL query using aliases.
 * Avoids N+1 requests and drastically improves performance.
 */
async function fetchAllYearsCalendar(username, years, token) {
  const fragments = years
    .map((year) => {
      const from = `${year}-01-01T00:00:00Z`;
      const to = `${year}-12-31T23:59:59Z`;
      return `
        y${year}: contributionsCollection(from: "${from}", to: "${to}") {
          contributionCalendar {
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }`;
    })
    .join("\n");

  const query = `
    query($login: String!) {
      user(login: $login) {
        ${fragments}
      }
    }
  `;

  const res = await request(
    { query, variables: { login: username } },
    { Authorization: `bearer ${token}` },
  );

  const user = userFrom(res);

  const contributions = {};
  for (const year of years) {
    const weeks = user[`y${year}`]?.contributionCalendar?.weeks || [];
    for (const week of weeks) {
      for (const day of week.contributionDays) {
        if (day.contributionCount > 0) {
          contributions[day.date] = day.contributionCount;
        }
      }
    }
  }

  return contributions;
}

const LOCALE_TO_BCP47 = {
  cn: "zh-CN",
  kr: "ko-KR",
  np: "ne-NP",
  se: "sv-SE",
  my: "ms-MY", // "my" is Malay in translations.js, not Burmese
  en: "en-US",
};

// Locales whose short month names are too wide for the card columns use numeric months.
const NUMERIC_MONTH_LOCALES = new Set([
  "pt-br", "kr", "ru", "ar", "bn", "cn", "zh-tw", "de", "hu", "ja", "np", "uk-ua", "ml", "vi",
]);

/**
 * Format a date for display (YYYY-MM-DD to "MMM D" or "MMM D, YYYY").
 */
function formatDateForDisplay(dateString, includeYear = false, locale = "en") {
  if (!dateString) return "";
  const date = new Date(dateString);
  const normalized = (locale || "en").toLowerCase();
  const bcp47 = LOCALE_TO_BCP47[normalized] || locale || "en-US";
  const options = {
    timeZone: "UTC",
    month: NUMERIC_MONTH_LOCALES.has(normalized) ? "numeric" : "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
  };
  try {
    return date.toLocaleDateString(bcp47, options);
  } catch {
    return date.toLocaleDateString("en-US", options);
  }
}

/**
 * Whether `timeZone` is an IANA time zone name that Intl accepts, such as
 * "Asia/Kolkata" or "UTC".
 * @param {string} timeZone
 * @returns {boolean}
 */
function isValidTimeZone(timeZone) {
  if (typeof timeZone !== "string" || timeZone === "") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * The calendar date (YYYY-MM-DD) of `date` in `timeZone`.
 * @param {Date} date
 * @param {string} timeZone
 * @returns {string}
 */
function dateInTimeZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * Check if a YYYY-MM-DD date string falls on an excluded weekday.
 *
 * @param {string} dateStr Date string in YYYY-MM-DD format.
 * @param {Set<number>} excludedIndices Set of excluded UTC weekday indices (0-6).
 * @returns {boolean} True if the date falls on an excluded weekday.
 */
function isExcludedDate(dateStr, excludedIndices) {
  if (excludedIndices.size === 0) return false;
  return excludedIndices.has(new Date(dateStr + "T00:00:00Z").getUTCDay());
}

/**
 * Check if two dates are consecutive when skipping excluded weekdays.
 *
 * @param {string} prevDate Earlier date string in YYYY-MM-DD format.
 * @param {string} currDate Later date string in YYYY-MM-DD format.
 * @param {Set<number>} excludedIndices Set of excluded UTC weekday indices (0-6).
 * @returns {boolean} True if only excluded weekdays lie between the two dates.
 */
function isConsecutiveWithExclusions(prevDate, currDate, excludedIndices) {
  const d = new Date(prevDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  while (true) {
    const nextStr = d.toISOString().split("T")[0];
    if (nextStr === currDate) return true;
    if (nextStr > currDate) return false;
    if (!isExcludedDate(nextStr, excludedIndices)) return false;
    d.setUTCDate(d.getUTCDate() + 1);
  }
}

/**
 * Calculate streaks and totals from all contribution days. "Today" and
 * "yesterday" are the calendar days in `timeZone` (UTC by default).
 *
 * @param {Record<string, number>} contributions Map of YYYY-MM-DD dates to contribution counts.
 * @param {string} [timeZone] IANA time zone name.
 * @param {Date} [now] Reference timestamp for "today".
 * @param {string | string[]} [excludeDays] Weekday names to exclude from streak calculations.
 * @param {string} [locale] Locale used only to format the displayed dates.
 * @returns {{
 *   currentStreak: number,
 *   longestStreak: number,
 *   totalContributions: number,
 *   firstContribution: string,
 *   currentStreakStart: string,
 *   currentStreakEnd: string,
 *   longestStreakStart: string,
 *   longestStreakEnd: string,
 * }} Calculated streak statistics.
 */
export function calculateStreaks(
  contributions,
  timeZone = "UTC",
  now = new Date(),
  excludeDays = [],
  locale = "en",
) {
  const { excludedIndices } = parseExcludeDays(excludeDays);
  const dates = Object.keys(contributions).sort();
  if (dates.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      totalContributions: 0,
      firstContribution: "",
      currentStreakStart: "",
      currentStreakEnd: "",
      longestStreakStart: "",
      longestStreakEnd: "",
    };
  }

  let totalContributions = 0;
  let longestStreak = 0;
  let tempStreak = 0;
  let prevDate = null;
  let currentStreak = 0;

  let currentStreakStart = null;
  let currentStreakEnd = null;
  let longestStreakStart = null;
  let longestStreakEnd = null;

  // find first contribution date
  const firstContribution = dates.find((d) => contributions[d] > 0);

  // today in the requested time zone
  const today = dateInTimeZone(now, timeZone);

  for (const date of dates) totalContributions += contributions[date];

  // Walk backward for current streak from today
  if (firstContribution && excludedIndices.size < 7) {
    const d = new Date(today + "T00:00:00Z");
    while (true) {
      const dateStr = d.toISOString().split("T")[0];
      if (dateStr < firstContribution) break;

      const count = contributions[dateStr] || 0;
      if (isExcludedDate(dateStr, excludedIndices)) {
        d.setUTCDate(d.getUTCDate() - 1);
        continue;
      }

      if (count > 0) {
        currentStreak++;
        currentStreakEnd ??= dateStr;
        currentStreakStart = dateStr;
        d.setUTCDate(d.getUTCDate() - 1);
      } else if (dateStr === today && currentStreak === 0) {
        // Today hasn't ended yet; check if streak ended on the previous non-excluded day
        d.setUTCDate(d.getUTCDate() - 1);
      } else {
        break;
      }
    }
  }

  // longest streak
  tempStreak = 0;
  prevDate = null;
  let tempStreakStart = null;

  for (const date of dates) {
    const count = contributions[date];
    if (isExcludedDate(date, excludedIndices)) {
      continue;
    }
    if (count > 0) {
      if (
        prevDate == null ||
        tempStreak === 0 ||
        !isConsecutiveWithExclusions(prevDate, date, excludedIndices)
      ) {
        tempStreak = 1;
        tempStreakStart = date;
      } else {
        tempStreak++;
      }

      if (tempStreak > longestStreak) {
        longestStreak = tempStreak;
        longestStreakStart = tempStreakStart || date;
        longestStreakEnd = date;
      }
    } else {
      tempStreak = 0;
    }
    prevDate = date;
  }

  const currentYear = Number(today.slice(0, 4));
  const longestEndIncludeYear = longestStreakEnd && new Date(longestStreakEnd).getUTCFullYear() !== currentYear;

  return {
    currentStreak,
    longestStreak,
    totalContributions,
    firstContribution: formatDateForDisplay(firstContribution, true, locale),
    currentStreakStart: formatDateForDisplay(currentStreakStart, true, locale),
    currentStreakEnd: formatDateForDisplay(currentStreakEnd, false, locale),
    longestStreakStart: formatDateForDisplay(longestStreakStart, true, locale),
    longestStreakEnd: formatDateForDisplay(longestStreakEnd, longestEndIncludeYear, locale),
  };
}

/**
 * Fetch the user's contributions per day ("YYYY-MM-DD" to count) for all years.
 * Optimized for performance (2 GraphQL calls total).
 */
const fetchContributions = async (username, token) => {
  if (!username) {
    throw new CustomError("Missing username parameter", CustomError.USER_NOT_FOUND);
  }

  try {
    // 1. fetch all contribution years
    const years = await fetchContributionYears(username, token);
    if (!years || years.length === 0) {
      return {};
    }

    // 2. single query for all years (alias-based)
    return await fetchAllYearsCalendar(username, years, token);
  } catch (err) {
    logger.error(err?.message);
    if (err instanceof CustomError) throw err; // keeps its type, so its cache time
    throw new CustomError(
      err?.message || "Could not fetch streak data.",
      CustomError.GRAPHQL_ERROR,
    );
  }
};

/**
 * Fetch the user's all-time contribution streak data, with days in UTC.
 */
const fetchStreak = async (username, token) =>
  calculateStreaks(await fetchContributions(username, token));

export { fetchStreak, fetchContributions, formatDateForDisplay, isValidTimeZone };
export default fetchStreak;
