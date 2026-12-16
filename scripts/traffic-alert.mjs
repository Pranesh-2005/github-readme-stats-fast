// Hourly traffic alert. Started by the Cloudflare Worker in alert-scheduler/ (GitHub's own cron is unreliable).
// Reads Vercel's hourly usage for the account that currently serves the main host, compares the last
// complete hour with a 7-day baseline, and opens / comments / closes a GitHub issue labelled `traffic-alert`.
//
//   VERCEL_TOKENS="acc1:<token>,acc3:<token>"  GITHUB_TOKEN=...  GITHUB_REPOSITORY=owner/repo
//   node scripts/traffic-alert.mjs [--dry-run]
//
// Costs no Vercel edge requests: api.vercel.com calls are not traffic on the project.
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const HOST = process.env.ALERT_HOST || "github-readme-stats-fast.vercel.app";
const LABEL = "traffic-alert";
const RECOMMENT_HOURS = 6; // while an alert stays open, add at most one comment per 6 h
const MONTHLY_LIMIT = 1_000_000; // Hobby edge requests per month

const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Pure decision logic, tested in tests/traffic-alert.test.js.
 * @param {{date:string,total:number,hits:number,fn:number,norun:number}[]} rows complete hours, oldest first
 * @returns {{status:"ok"|"alert", reasons:string[], last:object, base:object, last24:number}}
 */
export function evaluate(rows) {
  const last = rows.at(-1);
  // baseline: up to 7 days before the last 3 hours, so an ongoing spike doesn't raise its own bar
  const history = rows.slice(Math.max(0, rows.length - 3 - 168), Math.max(0, rows.length - 3));
  const base = {
    total: median(history.map((r) => r.total)),
    hits: median(history.map((r) => r.hits)),
    fn: median(history.map((r) => r.fn)),
    norun: median(history.map((r) => r.norun)),
  };
  const last24 = rows.slice(-24).reduce((s, r) => s + r.total, 0);
  const reasons = [];
  if (!last) return { status: "ok", reasons, last, base, last24 };

  if (last.total > Math.max(2500, 3 * base.total)) {
    const botLike = last.hits > 3 * Math.max(1, base.hits) && last.fn < 2 * Math.max(1, base.fn);
    reasons.push(
      `Requests spiked: ${last.total}/h vs usual ${Math.round(base.total)}/h.` +
        (botLike ? " Cache hits jumped while function runs stayed flat: likely one client re-requesting cached cards." : ""),
    );
  }
  if (last.norun > Math.max(1000, 5 * base.norun)) {
    reasons.push(
      `Misses without a function run: ${last.norun}/h vs usual ${Math.round(base.norun)}/h (redirect loop, or a blocked client retrying against a Deny rule).`,
    );
  }
  if (last24 > MONTHLY_LIMIT / 30) {
    reasons.push(`Last 24 h: ${last24} requests, above the ${Math.round(MONTHLY_LIMIT / 30)}/day pace that fits the 1M monthly limit.`);
  }
  return { status: reasons.length ? "alert" : "ok", reasons, last, base, last24 };
}

async function vercel(token, path) {
  const r = await fetch(`https://api.vercel.com${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Vercel ${path.split("?")[0]} -> ${r.status} ${j.error?.message || ""}`);
  return j;
}

// The account whose project owns HOST right now, so account switches need no config change.
async function servingAccount(tokens) {
  for (const { label, token } of tokens) {
    const { projects = [] } = await vercel(token, "/v9/projects?limit=100");
    for (const p of projects) {
      const { domains = [] } = await vercel(token, `/v9/projects/${p.id}/domains`);
      if (domains.some((d) => d.name === HOST)) return { label, token, project: p.name };
    }
  }
  throw new Error(`No account in VERCEL_TOKENS serves ${HOST}`);
}

async function hourlyRows(token) {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours())); // current hour start
  const from = new Date(end.getTime() - 8 * 24 * 3600e3);
  const j = await vercel(token, `/v2/usage?type=requests&granularity=hour&from=${from.toISOString()}&to=${now.toISOString()}`);
  return (j.data || [])
    .filter((d) => new Date(d.date) < end) // complete hours only
    .map((d) => {
      const hits = d.request_hit_count || 0;
      const misses = d.request_miss_count || 0;
      const fn = d.function_invocation_successful_count || 0;
      return { date: d.date, total: hits + misses, hits, fn, norun: Math.max(0, misses - fn) };
    });
}

async function gh(path, method = "GET", body) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: body && JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`GitHub ${method} ${path} -> ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

function report(acct, res) {
  const l = res.last;
  return [
    `**Account:** ${acct.label} (${acct.project}) serving \`${HOST}\``,
    `**Hour:** ${l?.date} UTC`,
    "",
    "| | last hour | usual (7-day median) |",
    "|---|---|---|",
    `| Requests | ${l?.total} | ${Math.round(res.base.total)} |`,
    `| Cache hits | ${l?.hits} | ${Math.round(res.base.hits)} |`,
    `| Function runs | ${l?.fn} | ${Math.round(res.base.fn)} |`,
    `| Misses without a run | ${l?.norun} | ${Math.round(res.base.norun)} |`,
    "",
    `Last 24 h total: ${res.last24}`,
  ].join("\n");
}

async function main() {
  const dry = process.argv.includes("--dry-run");
  const tokens = (process.env.VERCEL_TOKENS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const i = s.indexOf(":");
      return i > 0 ? { label: s.slice(0, i), token: s.slice(i + 1) } : { label: "vercel", token: s };
    });
  if (!tokens.length) throw new Error("VERCEL_TOKENS is empty");

  const acct = await servingAccount(tokens);
  const res = evaluate(await hourlyRows(acct.token));
  const summary = `${res.status.toUpperCase()}\n\n${res.reasons.map((r) => `- ${r}`).join("\n")}\n\n${report(acct, res)}`;
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
  if (dry) return;

  const open = (await gh(`/issues?state=open&labels=${LABEL}&per_page=1`))[0];
  if (res.status === "alert") {
    const body =
      `${res.reasons.map((r) => `- ${r}`).join("\n")}\n\n${report(acct, res)}\n\n` +
      "**Next step:** Vercel → project → Firewall → Traffic, find the top IP / JA4, then add it under " +
      "**Firewall → Rules → IP Blocking** (IP-blocked requests don't count toward usage; plain Deny rules do).";
    if (!open) {
      await gh("/issues", "POST", { title: `Traffic alert: ${HOST}`, body, labels: [LABEL] });
    } else if (Date.now() - new Date(open.updated_at).getTime() > RECOMMENT_HOURS * 3600e3) {
      await gh(`/issues/${open.number}/comments`, "POST", { body: `Still elevated.\n\n${body}` });
    }
  } else if (open) {
    await gh(`/issues/${open.number}/comments`, "POST", { body: `Back to normal.\n\n${report(acct, res)}` });
    await gh(`/issues/${open.number}`, "PATCH", { state: "closed" });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
