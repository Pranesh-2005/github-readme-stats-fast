// @ts-check

// Own file so only the pin and gist cards load emoji-name-map (~12ms of a cold start).
import toEmoji from "emoji-name-map";

/**
 * Parse emoji from string.
 *
 * @param {string} str String to parse emoji from.
 * @returns {string} String with emoji parsed.
 */
const parseEmojis = (str) => {
  if (!str) {
    throw new Error("[parseEmoji]: str argument not provided");
  }
  return str.replace(/:\w+:/gm, (emoji) => {
    return toEmoji.get(emoji) || "";
  });
};

export { parseEmojis };
