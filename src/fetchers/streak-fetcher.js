import { request, CustomError, logger } from "../common/utils.js";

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
  const user = res?.data?.user || res?.data?.data?.user;
  if (!user)
    throw new CustomError("Could not fetch user.", CustomError.USER_NOT_FOUND);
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

  const user = res?.data?.user || res?.data?.data?.user;
  if (!user)
    throw new CustomError("Could not fetch user.", CustomError.USER_NOT_FOUND);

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

/**
 * Format a date for display (YYYY-MM-DD to "MMM D" or "MMM D, YYYY").
 */
function formatDateForDisplay(dateString, includeYear = false) {
  if (!dateString) return "";
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
  });
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Parse the `exclude_days` query value into three-letter day names.
 * Accepts comma-separated, case-insensitive names such as "sat, SUN".
 * @param {string|string[]|undefined} value
 * @returns {string[]}
 */
export function parseExcludeDays(value) {
  if (value == null || value === "") { return []; }

  const parts = (Array.isArray(value) ? value.join(",") : String(value))
    .split(",")
    .map((day) => day.trim())
    .filter(Boolean)
    .map((day) => day.charAt(0).toUpperCase() + day.slice(1).toLowerCase());

  const unknown = parts.filter((day) => !WEEKDAYS.includes(day));
  if (unknown.length > 0) {
    throw new Error(
      `Invalid \`exclude_days\`: ${unknown.join(", ")}. Use three-letter day names: ${WEEKDAYS.join(", ")}.`,
    );
  }

  return [...new Set(parts)];
}

/**
 * Calculate streaks and totals from all contribution days (GitHub-accurate, UTC aware).
 * @param {Record<string, number>} contributions contribution count keyed by YYYY-MM-DD
 * @param {string[]} excludeDays three-letter weekday names that neither extend nor break a streak
 */
export function calculateStreaks(contributions, excludeDays = []) {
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

  const excluded = new Set(excludeDays);
  const weekdayOf = (dateString) =>
    WEEKDAYS[new Date(`${dateString}T00:00:00Z`).getUTCDay()];
  const isExcluded = (dateString) => excluded.has(weekdayOf(dateString));

  let totalContributions = 0;
  for (const date of dates) totalContributions += contributions[date];

  // find first contribution date
  const firstContribution = dates.find((d) => contributions[d] > 0);

  // today in UTC
  const now = new Date();
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  )
    .toISOString()
    .split("T")[0];

  let currentStreak = 0;
  let currentStreakStart = null;
  let currentStreakEnd = null;

  // Walk backward from today. An excluded day neither adds to the streak nor
  // ends it. Today may still be in progress, so a zero there is not a break.
  const cursor = new Date(`${today}T00:00:00Z`);
  while (true) {
    const dateStr = cursor.toISOString().split("T")[0];
    if (!isExcluded(dateStr)) {
      const count = contributions[dateStr] || 0;
      if (count > 0) {
        currentStreak++;
        currentStreakEnd ??= dateStr;
        currentStreakStart = dateStr;
      } else if (dateStr !== today) {
        break;
      }
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  // Longest streak: walk every calendar day so excluded days can be skipped
  // without counting as either a contribution or a gap.
  let longestStreak = 0;
  let tempStreak = 0;
  let tempStreakStart = null;
  let longestStreakStart = null;
  let longestStreakEnd = null;

  const firstDay = new Date(`${dates[0]}T00:00:00Z`);
  const lastDay = new Date(`${dates[dates.length - 1]}T00:00:00Z`);
  for (
    let day = firstDay;
    day <= lastDay;
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    const dateStr = day.toISOString().split("T")[0];
    if (isExcluded(dateStr)) continue;

    if ((contributions[dateStr] || 0) > 0) {
      if (tempStreak === 0) tempStreakStart = dateStr;
      tempStreak++;
      if (tempStreak > longestStreak) {
        longestStreak = tempStreak;
        longestStreakStart = tempStreakStart;
        longestStreakEnd = dateStr;
      }
    } else {
      tempStreak = 0;
      tempStreakStart = null;
    }
  }

  const currentYear = now.getUTCFullYear();
  const longestEndIncludeYear = longestStreakEnd && new Date(longestStreakEnd).getUTCFullYear() !== currentYear;

  return {
    currentStreak,
    longestStreak,
    totalContributions,
    firstContribution: formatDateForDisplay(firstContribution, true),
    currentStreakStart: formatDateForDisplay(currentStreakStart, true),
    currentStreakEnd: formatDateForDisplay(currentStreakEnd),
    longestStreakStart: formatDateForDisplay(longestStreakStart, true),
    longestStreakEnd: formatDateForDisplay(longestStreakEnd, longestEndIncludeYear),
  };
}

/**
 * Fetch the user's all-time contribution streak data.
 * Optimized for performance (2 GraphQL calls total).
 */
const fetchStreak = async (username, token, excludeDays = []) => {
  if (!username) {
    throw new CustomError("Missing username parameter", CustomError.USER_NOT_FOUND);
  }

  try {
    // 1. fetch all contribution years
    const years = await fetchContributionYears(username, token);
    if (!years || years.length === 0) {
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

    // 2. single query for all years (alias-based)
    const contributions = await fetchAllYearsCalendar(username, years, token);

    // 3. compute streaks
    return calculateStreaks(contributions, excludeDays);
  } catch (err) {
    logger.error(err);
    throw new CustomError(
      err?.message || "Could not fetch streak data.",
      CustomError.GRAPHQL_ERROR,
    );
  }
};

export { fetchStreak, formatDateForDisplay };
export default fetchStreak;
