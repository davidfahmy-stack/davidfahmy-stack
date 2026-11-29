import fs from "node:fs";

const USERNAME = "davidfahmy-stack";
const TOKEN = process.env.GITHUB_TOKEN;

const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "davidfahmy-telemetry-bot",
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function fetchJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${url}`);
  return res.json();
}

async function main() {
  const [user, repos] = await Promise.all([
    fetchJson(`https://api.github.com/users/${USERNAME}`),
    fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=pushed`),
  ]);

  const ownRepos = repos.filter((r) => !r.fork && r.name.toLowerCase() !== USERNAME.toLowerCase());
  const totalStars = ownRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);

  const langCounts = {};
  for (const r of ownRepos) {
    if (r.language) langCounts[r.language] = (langCounts[r.language] || 0) + 1;
  }
  const topLangs = Object.entries(langCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([lang]) => `\`${lang}\``)
    .join(" · ") || "`TypeScript` · `JavaScript`";

  const recentRows = ownRepos
    .slice(0, 4)
    .map((r) => {
      const updated = new Date(r.pushed_at).toISOString().split("T")[0];
      const lang = r.language ? `\`${r.language}\`` : "`Web`";
      return `| [**${r.name}**](${r.html_url}) | ${lang} | ${updated} |`;
    })
    .join("\n");

  const updatedDate = new Date().toISOString().split("T")[0];

  const block = [
    "<!-- STARK-TELEMETRY:START -->",
    `| Public Repos | Total Stars | Top Languages | Last Sync |`,
    `| :---: | :---: | :---: | :---: |`,
    `| **${user.public_repos}** | **${totalStars}** | ${topLangs} | \`${updatedDate}\` |`,
    "",
    "#### ⚡ Recently Shipped",
    "| Repository | Primary Stack | Last Push |",
    "| :--- | :---: | :---: |",
    recentRows,
    "<!-- STARK-TELEMETRY:END -->",
  ].join("\n");

  const readme = fs.readFileSync("README.md", "utf8");
  const updatedReadme = readme.replace(
    /<!-- STARK-TELEMETRY:START -->[\s\S]*?<!-- STARK-TELEMETRY:END -->/,
    block
  );

  if (updatedReadme !== readme) {
    fs.writeFileSync("README.md", updatedReadme, "utf8");
    console.log("README telemetry updated.");
  } else {
    console.log("No telemetry changes.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
