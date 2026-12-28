// Headless checks for the portfolio. Serves the folder itself, then runs Chromium headless.
//   node tests/site.test.mjs            (needs playwright-core; set PW_CORE to its folder if not installed here)
//   SHOTS=/some/dir node tests/site.test.mjs   saves a full-page screenshot per screen size
//   CHROME_PATH=/path/to/chrome-headless-shell   use a specific headless browser build
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || "playwright-core");
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SHOTS = process.env.SHOTS;
const SIZES = [[320, 640], [375, 812], [414, 896], [768, 1024], [1024, 768], [1280, 800], [1920, 1080]];
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".pdf": "application/pdf", ".xml": "application/xml", ".txt": "text/plain" };

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" }).end(await readFile(file));
  } catch {
    res.writeHead(404, { "content-type": "text/html" }).end(await readFile(join(ROOT, "404.html")));
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}`;

let passed = 0, failed = 0;
const check = (ok, name, extra = "") => {
  if (ok) passed++; else { failed++; console.log(`FAIL ${name} ${extra}`); }
};

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  // 1. Static checks on the HTML.
  const html = await readFile(join(ROOT, "index.html"), "utf8");
  check(!/\+44|07\d{3}\s?\d{6}|7459|490787/.test(html), "no phone number in HTML");
  check(!/citizen/i.test(html), "no mention of citizenship");
  const meta = (re) => (html.match(re) || [])[1];
  const site = meta(/<link rel="canonical" href="([^"]+)"/);
  check(/^https:\/\/[^/]+\/$/.test(site || ""), "canonical is absolute", site);
  check(meta(/property="og:url" content="([^"]+)"/) === site, "og:url matches canonical");
  check(meta(/property="og:image" content="([^"]+)"/) === site + "og.png", "og:image absolute");
  check(meta(/name="twitter:card" content="([^"]+)"/) === "summary_large_image", "twitter card");
  const desc = meta(/<meta name="description" content="([^"]+)"/) || "";
  check(desc.length >= 70 && desc.length <= 300, "meta description length", desc.length);
  const { createHash } = await import("node:crypto");
  const headers = await readFile(join(ROOT, "_headers"), "utf8");
  for (const f of ["index.html", "cv/index.html"]) {
    const src = await readFile(join(ROOT, f), "utf8");
    for (const [, code] of src.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      const hash = createHash("sha256").update(code).digest("base64");
      check(headers.includes(`'sha256-${hash}'`), `CSP allows the inline script in ${f}`);
    }
  }
  const home = await readFile(join(ROOT, "index.html"), "utf8");
  check(/data-stat="contrib">[1-9]/.test(home) && /<svg class="heat"/.test(home) && /<!-- langs:start --><li>/.test(home), "Proof section has real numbers, heatmap and languages");
  const png = await readFile(join(ROOT, "og.png"));
  check(png.readUInt32BE(16) === 1200 && png.readUInt32BE(20) === 630, "og.png is 1200x630");
  const sitemap = await readFile(join(ROOT, "sitemap.xml"), "utf8");
  check(sitemap.includes(`<loc>${site}</loc>`), "sitemap lists the canonical URL");
  const robots = await readFile(join(ROOT, "robots.txt"), "utf8");
  check(robots.includes(`Sitemap: ${site}sitemap.xml`), "robots points to sitemap");
  const { execFileSync } = await import("node:child_process");
  try {
    const cv = execFileSync("pdftotext", [join(ROOT, "cv/Deep_Patel_CV.pdf"), "-"], { encoding: "utf8" });
    check(!/\+44|7459|490787/.test(cv), "CV PDF has no phone number");
    check(cv.includes("dkpatel24@proton.me"), "CV PDF keeps the email");
  } catch { console.log("skip: pdftotext not found"); }

  // 2. Each screen size: errors, failed requests, overflow, screenshot.
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const errors = [];
    const bad = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("response", (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    // Scroll through so lazy images and reveals load.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
      scrollTo(0, 0);
    });
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `no sideways scroll at ${w}px`, `${overflow}px`);
    check(errors.length === 0, `no console errors at ${w}px`, errors.join(" | "));
    check(bad.length === 0, `no failed requests at ${w}px`, bad.join(" | "));
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src));
    check(broken.length === 0, `images load at ${w}px`, broken.join(" "));
    const small = await page.evaluate(() => [...document.querySelectorAll("a, button, input")]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" && (r.height < 24 || r.width < 24); })
      .map((el) => el.textContent.trim() || el.outerHTML.slice(0, 40)));
    check(small.length === 0, `tap targets at least 24px at ${w}px`, small.join(" | "));
    if (SHOTS) {
      await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}.js .hero-name .ch,.js .hero *{opacity:1!important;transform:none!important}.bar,.where{position:absolute!important}" });
      await page.evaluate(async () => {
        document.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-in"));
        document.querySelectorAll(".statement .w").forEach((w) => w.classList.add("on"));
        await Promise.all([...document.images].map((i) => { i.loading = "eager"; return i.decode().catch(() => {}); }));
      });
      await page.screenshot({ path: `${SHOTS}/shot-${w}.png`, fullPage: true });
    }
    await ctx.close();
  }

  // 3. Behaviour.
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const page = await ctx.newPage();
  await page.goto(BASE + "/");
  check(await page.locator("h1").count() === 1, "exactly one h1");
  check(await page.evaluate(() => [...document.images].every((i) => i.hasAttribute("alt"))), "every image has alt");
  await page.keyboard.press("Tab");
  check(await page.evaluate(() => document.activeElement.classList.contains("skip")), "skip link is first tab stop");
  const toggle = page.locator(".nav-toggle");
  await toggle.click();
  check(await toggle.getAttribute("aria-expanded") === "true", "menu opens");
  check(await page.locator("#nav-list a[href='#work']").isVisible(), "menu links visible when open");
  await page.keyboard.press("Escape");
  check(await toggle.getAttribute("aria-expanded") === "false", "Escape closes menu");
  await page.locator(".sw3-hit").click();
  check(await page.locator(".scene").evaluate((el) => el.classList.contains("manual") && el.classList.contains("is-on")) && (await page.locator(".sw3-hit").getAttribute("aria-checked")) === "true", "Anime4Nerd demo switch turns on");
  const gl = await page.evaluate(() => !!document.querySelector(".hero-gl").getContext("webgl"));
  check(gl, "hero WebGL context works");
  await ctx.close();

  const rctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const rpage = await rctx.newPage();
  await rpage.goto(BASE + "/");
  const unlit = await rpage.evaluate(() => [...document.querySelectorAll(".statement .w")].filter((w) => !w.classList.contains("on")).length);
  check(unlit === 0, "reduced motion: statement fully readable");
  await rctx.close();

  const nctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
  const npage = await nctx.newPage();
  await npage.goto(BASE + "/");
  check(await npage.locator("#work .proj").first().isVisible(), "content visible without JavaScript");
  await nctx.close();

  const cvp = await browser.newPage();
  const cvr = await cvp.goto(BASE + "/cv/");
  check(cvr.status() === 200, "CV page loads");
  const cvText = await cvp.locator("main").innerText();
  check(!/\+44|7459|490787/.test(cvText) && cvText.includes("dkpatel24@proton.me"), "CV page: email, no phone");
  check(await cvp.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "CV page: no sideways scroll");
  check((await cvp.request.get(BASE + "/cv/Deep_Patel_CV.pdf")).ok(), "CV PDF link works");
  const dlCtx = await browser.newContext({ acceptDownloads: true });
  const dlPage = await dlCtx.newPage();
  await dlPage.goto(BASE + "/cv/");
  const [dl] = await Promise.all([dlPage.waitForEvent("download", { timeout: 5000 }).catch(() => null), dlPage.locator(".cv-acts a[download]").click()]);
  check(dl && dl.suggestedFilename() === "Deep_Patel_CV.pdf", "Download PDF button saves the file", dl ? dl.suggestedFilename() : "no download");
  if (dl) { const size = (await stat(await dl.path())).size; check(size > 50000, "downloaded PDF is complete", size); }
  await dlCtx.close();
  check(await cvp.locator(".bar .nav a[href='/#work']").count() === 1, "CV page uses the site header");
  await cvp.setViewportSize({ width: 320, height: 640 });
  check(await cvp.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "CV page: no sideways scroll at 320px");
  await cvp.close();

  const r404 = await (await browser.newPage()).goto(BASE + "/nope");
  check(r404.status() === 404, "unknown page returns 404");
} finally {
  await browser.close();
  server.close();
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
