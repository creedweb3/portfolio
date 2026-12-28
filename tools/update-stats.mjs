// Refreshes the numbers in the "Proof" section of index.html from public sources:
// GitHub (repos, stars, languages, latest commits, the public contribution calendar)
// and the Chrome Web Store listing of Anime4Nerd (users, rating, ratings).
// Runs daily from .github/workflows/stats.yml; run it by hand with `node tools/update-stats.mjs`.
// Only public data is read. If a source fails, its old values stay.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = join(ROOT, "index.html");
const USER = "creedweb3";
const LISTING = "https://chromewebstore.google.com/detail/anime4nerd/kblnmcdmlgeidaclnhjmcffefmkehkpm?hl=en";
const UA = { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) portfolio-stats" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const day = (iso) => { const d = new Date(iso); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

async function gh(path) {
  const headers = { ...UA, accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`GitHub ${path}: HTTP ${res.status}`);
  return res.json();
}

async function github() {
  const repos = (await gh(`/users/${USER}/repos?per_page=100&type=owner`)).filter((r) => !r.fork && !r.private);
  const bytes = {};
  for (const r of repos) for (const [lang, n] of Object.entries(await gh(`/repos/${USER}/${r.name}/languages`))) bytes[lang] = (bytes[lang] || 0) + n;
  const total = Object.values(bytes).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(bytes).sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 5).map(([name, n]) => ({ name, pct: (100 * n) / total }));
  const other = 100 - top.reduce((a, l) => a + l.pct, 0);
  if (other >= 0.5) top.push({ name: "Other", pct: other });
  // The newest commit in each of the 3 most recently pushed repos (skipping the profile README repo).
  const recent = repos.filter((r) => r.name.toLowerCase() !== USER).sort((a, b) => b.pushed_at.localeCompare(a.pushed_at)).slice(0, 3);
  const commits = [];
  for (const r of recent) {
    const [c] = await gh(`/repos/${USER}/${r.name}/commits?per_page=1`);
    commits.push({ repo: r.name, msg: c.commit.message.split("\n")[0], date: c.commit.committer.date });
  }
  commits.sort((a, b) => b.date.localeCompare(a.date));
  return {
    repos: repos.length,
    stars: repos.reduce((a, r) => a + r.stargazers_count, 0),
    langs: top,
    push: commits.slice(0, 3),
  };
}

// GitHub's official contribution calendar (the same total the profile and its README show).
// The GraphQL API needs a token (GITHUB_TOKEN in the workflow); without one, fall back to the public calendar page.
const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
async function calendar() {
  if (process.env.GITHUB_TOKEN) {
    const query = `query { user(login: "${USER}") { contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionLevel } } } } } }`;
    const res = await fetch("https://api.github.com/graphql", { method: "POST", headers: { ...UA, authorization: `Bearer ${process.env.GITHUB_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ query }) });
    const cal = res.ok && (await res.json()).data?.user?.contributionsCollection?.contributionCalendar;
    if (cal) {
      const days = cal.weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, level: LEVEL[d.contributionLevel] ?? 0 }));
      days.sort((x, y) => x.date.localeCompare(y.date));
      if (days.length >= 300) return { total: cal.totalContributions.toLocaleString("en-GB"), days };
    }
  }
  const res = await fetch(`https://github.com/users/${USER}/contributions`, { headers: UA });
  if (!res.ok) throw new Error(`calendar: HTTP ${res.status}`);
  const html = await res.text();
  const total = /([\d,]+)\s+contributions?\s+in the last year/.exec(html)?.[1];
  const days = [...html.matchAll(/data-date="(\d{4}-\d\d-\d\d)"[^>]*data-level="(\d)"/g)].map((m) => ({ date: m[1], level: +m[2] }));
  if (!total || days.length < 300) throw new Error("calendar page changed");
  days.sort((a, b) => a.date.localeCompare(b.date));
  return { total, days };
}

async function store() {
  const res = await fetch(LISTING, { headers: { ...UA, "accept-language": "en" } });
  if (!res.ok) throw new Error(`store page: HTTP ${res.status}`);
  const html = await res.text();
  const count = />([\d.,]+K?) ratings?</.exec(html);
  const rating = count && [...html.slice(0, count.index).matchAll(/([0-5](?:\.\d)?) out of 5/g)].pop()?.[1];
  const users = />([\d.,]+[KM]?)<\/span><span[^>]*>users</.exec(html)?.[1];
  if (!rating || !count || !users) throw new Error("store page changed");
  return { rating: Number(rating).toFixed(1), ratings: count[1], users: /[KM]$/.test(users) ? `${users}+` : users };
}

// Heatmap: one column per week, Sunday at the top, like GitHub's own.
function heatmap({ days, total }) {
  const first = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const cell = 11, gap = 3, step = cell + gap;
  const weeks = Math.ceil((days.length + first) / 7);
  let rects = "", months = "", lastMonth = -1;
  const starts = [];
  days.forEach((d, i) => {
    const w = Math.floor((i + first) / 7), dow = (i + first) % 7;
    rects += `<rect x="${w * step}" y="${16 + dow * step}" width="${cell}" height="${cell}" class="l${d.level}"/>`;
    const m = +d.date.slice(5, 7) - 1;
    if (dow === 0 && m !== lastMonth) { starts.push([w, m]); lastMonth = m; }
  });
  // Label each month where it starts; drop one that would crowd the next label or the right edge.
  starts.forEach(([w, m], i) => {
    const next = starts[i + 1]?.[0] ?? weeks;
    if (next - w >= 3) months += `<text x="${w * step}" y="10">${MONTHS[m]}</text>`;
  });
  const label = `${total} contributions on GitHub in the last 12 months, shown as a heatmap`;
  return `<svg class="heat" viewBox="0 0 ${weeks * step - gap} ${16 + 7 * step - gap}" role="img" aria-label="${label}">${months}${rects}</svg>`;
}

function langs(list) {
  return list.map((l) => {
    const pct = l.pct < 1 ? "<1" : Math.round(l.pct);
    return `<li><span>${esc(l.name)}</span><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="6" class="track"/><rect width="${l.pct.toFixed(1)}" height="6"/></svg><b>${pct}%</b></li>`;
  }).join("");
}

// optional: the number may not be on the page any more (Proof is GitHub-only; the user count is not shown).
const put = (html, key, value, optional = false) => {
  const re = new RegExp(`(data-stat="${key}"[^>]*>)[^<]*(<)`, "g");
  if (!re.test(html)) { if (optional) return html; throw new Error(`no data-stat="${key}" in index.html`); }
  return html.replace(re, `$1${esc(value)}$2`);
};
const block = (html, key, value) => {
  const re = new RegExp(`(<!-- ${key}:start -->)[\\s\\S]*?(<!-- ${key}:end -->)`);
  if (!re.test(html)) throw new Error(`no ${key} block in index.html`);
  return html.replace(re, `$1${value}$2`);
};

let html = readFileSync(PAGE, "utf8");
const results = await Promise.allSettled([github(), calendar(), store()]);
const [g, c, s] = results.map((r) => (r.status === "fulfilled" ? r.value : (console.error(r.reason.message), null)));
if (g) {
  html = put(html, "repos", g.repos);
  html = put(html, "stars", g.stars);
  html = block(html, "langs", langs(g.langs));
  html = block(html, "push", g.push.map((c) => `<li><b>${esc(c.repo)}</b><span>${esc(c.msg)}</span><time datetime="${c.date.slice(0, 10)}">${day(c.date)}</time></li>`).join(""));
}
if (c) {
  html = put(html, "contrib", c.total);
  html = block(html, "heat", heatmap(c));
}
if (s) {
  html = put(html, "users", s.users, true);
  html = put(html, "rating", s.rating);
  html = put(html, "ratings", s.ratings);
}
if (g || c || s) {
  const now = new Date().toISOString();
  html = html.replace(/(data-stat="updated" datetime=")[^"]*("[^>]*>)[^<]*/, `$1${now.slice(0, 10)}$2${day(now)}`);
}
writeFileSync(PAGE, html);
console.log(`github ${g ? "ok" : "failed"}, calendar ${c ? "ok" : "failed"}, store ${s ? "ok" : "failed"}`);
if (!g && !c && !s) process.exit(1);
