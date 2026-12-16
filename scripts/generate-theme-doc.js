// Renders the preview images used by themes/README.md into .github/themes, so
// opening that page costs no function runs. Run it after adding a theme:
//   node --env-file=.env scripts/generate-theme-doc.js
import { mkdirSync, writeFileSync } from "node:fs";

// Keep local settings out of the output, and don't log these renders as traffic.
delete process.env.ANALYTICS_URL;
// PAT_1 is the owner's own token and would count private commits. Visitors should
// see the public number, so use another account's token.
if (process.env.PAT_2) process.env.PAT_1 = process.env.PAT_2;

const { themes } = await import("../themes/index.js");
const username = "pranesh-2005";
const cards = {
  stats: ["index", { username, show_icons: "true", hide: "contribs,prs" }],
  pin: ["pin", { username, repo: "github-readme-stats-fast" }],
  streak: ["streak", { username }],
};
const out = new URL("../.github/themes/", import.meta.url);
mkdirSync(out, { recursive: true });

for (const [card, [file, query]] of Object.entries(cards)) {
  const { default: handler } = await import(`../api/${file}.js`);
  for (const theme of Object.keys(themes)) {
    let svg = "";
    let cache = "";
    const res = {
      setHeader: (k, v) => k === "Cache-Control" && (cache = v),
      send: (body) => (svg = body),
    };
    await handler({ query: { ...query, theme }, headers: {} }, res);
    // Error cards are the only ones where the browser time is half the CDN time.
    const [, browser, cdn] = /max-age=(\d+), s-maxage=(\d+)/.exec(cache) ?? [];
    if (!cdn || browser !== cdn) throw new Error(`${card}/${theme} failed`);
    writeFileSync(new URL(`${card}-${theme}.svg`, out), svg);
  }
}
console.log(`Wrote ${Object.keys(themes).length * 3} images`);
