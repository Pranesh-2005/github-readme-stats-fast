// Cloudflare Worker cron: starts the `traffic-alert` GitHub Actions workflow every hour, on time.
// GitHub's own `schedule:` trigger is best-effort (runs late or not at all).
export default {
  async scheduled(event, env) {
    const res = await fetch(
      `https://api.github.com/repos/${env.REPO}/actions/workflows/traffic-alert.yml/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.GH_TOKEN}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "traffic-alert-cron-worker",
        },
        body: JSON.stringify({ ref: env.BRANCH }),
      },
    );
    // Throwing marks the cron run as failed in the Worker's logs.
    if (res.status !== 204) throw new Error(`dispatch failed: ${res.status} ${await res.text()}`);
  },
};
