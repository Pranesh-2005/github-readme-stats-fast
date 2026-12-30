import { http } from "../common/http.js";
import { CustomError, MissingParamError } from "../common/utils.js";

// host[:port][/path] of a public name: no IPs, localhost, credentials or query.
const API_DOMAIN = /^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?(\/[\w.~-]+)*\/?$/i;

/**
 * WakaTime data fetcher.
 *
 * @param {{username: string, api_domain: string }} props Fetcher props.
 * @returns {Promise<WakaTimeData>} WakaTime data response.
 */
const fetchWakatimeStats = async ({ username, api_domain }) => {
  if (!username) {
    throw new MissingParamError(["username"]);
  }

  if (api_domain && !API_DOMAIN.test(api_domain)) {
    throw new CustomError("Invalid api_domain", CustomError.INVALID_PARAM);
  }

  try {
    const { data } = await http(
      `https://${
        api_domain ? api_domain.replace(/\/$/gi, "") : "wakatime.com"
      }/api/v1/users/${encodeURIComponent(username)}/stats?is_including_today=true`,
      { timeout: 10000 }, // api_domain can be any server: don't let a slow one hold us
    );

    return data.data;
  } catch (err) {
    const status = err.response?.status;
    if (!status || status >= 500 || status === 429) {
      throw new CustomError(
        "Could not reach WakaTime",
        CustomError.WAKATIME_ERROR,
      );
    }
    if (status < 200 || status > 299) {
      throw new CustomError(
        `Could not resolve to a User with the login of '${username}'`,
        "WAKATIME_USER_NOT_FOUND",
      );
    }
    throw err;
  }
};

export { fetchWakatimeStats };
export default fetchWakatimeStats;
