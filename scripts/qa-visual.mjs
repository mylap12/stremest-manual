#!/usr/bin/env node
/**
 * Local visual smoke test. Requires a static server on http://127.0.0.1:4321
 * (python -m http.server 4321 --directory dist) and a local Chrome install.
 * Saves screenshots to the directory given as the first argument.
 */
import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const outDir = path.resolve(process.argv[2] || "C:/Users/AJ/AppData/Local/Temp/opencode/streameast-qa");
await mkdir(outDir, { recursive: true });
// Pick a match page that exists in the current build instead of a fixed slug,
// because the ReedStreams schedule changes on every rebuild.
const built = JSON.parse(readFileSync(new URL("../dist/data/built-matches.json", import.meta.url), "utf8"));
const matchPath = built.paths.find((item) => item.startsWith("/matches/")) || "/schedule/";
const base = "http://127.0.0.1:4321";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  args: ["--disable-gpu", "--hide-scrollbars"]
});

const issues = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.on("console", (message) => {
  if (message.type() === "error") issues.push(`console: ${message.text()}`);
});
page.on("pageerror", (error) => issues.push(`pageerror: ${error.message}`));

async function open(pathname, waitMs = 900) {
  const response = await page.goto(base + pathname, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(waitMs);
  const broken = await page.evaluate(() =>
    Array.from(document.images)
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.getAttribute("src"))
  );
  if (broken.length) issues.push(`${pathname} broken images: ${broken.join(", ")}`);
  return response?.status() ?? 0;
}

async function shot(name, options = {}) {
  await page.screenshot({ path: path.join(outDir, name), ...options });
}

// Desktop pages
console.log("home", await open("/", 700));
await shot("home-top.png");
await page.locator("#leagues-title").scrollIntoViewIfNeeded();
await page.waitForTimeout(350);
await shot("home-leagues.png");
await page.locator("#guide").scrollIntoViewIfNeeded();
await page.waitForTimeout(350);
await shot("home-article.png");
await page.locator("#frequently-asked-questions").scrollIntoViewIfNeeded();
await page.waitForTimeout(350);
await shot("home-faq.png");
await page.locator(".site-footer").scrollIntoViewIfNeeded();
await page.waitForTimeout(250);
await shot("home-footer.png");

console.log("league nba", await open("/league/nba/", 1200));
await shot("league-nba-top.png");
await page.locator("#schedule").scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await shot("league-nba-board.png");
await page.locator(".league-about").scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await shot("league-nba-about.png");

console.log("match", await open(matchPath, 700));
await shot("match-top.png");
await page.locator(".match-guide").scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await shot("match-guide.png");

console.log("schedule", await open("/schedule/", 1100));
await shot("schedule-top.png");

console.log("about", await open("/about/", 500));
await shot("about-top.png");
await page.locator("#profile").scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await shot("about-profile.png");

console.log("contact", await open("/contact/", 400));
await shot("contact.png");

console.log("privacy", await open("/privacy/", 300));
await shot("privacy.png");

console.log("search", await open("/search/?q=arsenal", 1000));
await shot("search.png");

console.log("404", await open("/404.html", 300));
await shot("404.png");

// Mobile pages
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const m = await mobile.newPage();
m.on("console", (message) => {
  if (message.type() === "error") issues.push(`mobile console: ${message.text()}`);
});
m.on("pageerror", (error) => issues.push(`mobile pageerror: ${error.message}`));

async function mopen(pathname, waitMs = 700) {
  await m.goto(base + pathname, { waitUntil: "domcontentloaded", timeout: 45000 });
  await m.evaluate(() => document.fonts.ready);
  await m.waitForTimeout(waitMs);
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) issues.push(`mobile horizontal overflow (${overflow}px) on ${pathname}`);
}
async function mshot(name) {
  await m.screenshot({ path: path.join(outDir, name) });
}

await mopen("/", 700);
await mshot("m-home-top.png");
await m.locator("#leagues-title").scrollIntoViewIfNeeded();
await m.waitForTimeout(250);
await mshot("m-home-leagues.png");
await m.locator("#guide").scrollIntoViewIfNeeded();
await m.waitForTimeout(250);
await mshot("m-home-article.png");

await mopen("/league/nba/", 1000);
await mshot("m-league-nba-top.png");
await m.locator("#schedule").scrollIntoViewIfNeeded();
await m.waitForTimeout(250);
await mshot("m-league-nba-board.png");

await mopen(matchPath, 700);
await mshot("m-match-top.png");

await mopen("/about/", 400);
await m.locator("#profile").scrollIntoViewIfNeeded();
await m.waitForTimeout(250);
await mshot("m-about-profile.png");

await mopen("/schedule/", 900);
await m.locator(".site-header__inner").scrollIntoViewIfNeeded();
await m.click("#nav-toggle");
await m.waitForTimeout(250);
await mshot("m-nav-open.png");

await browser.close();
console.log(`Screenshots: ${outDir}`);
if (issues.length) {
  console.log("ISSUES:\n" + [...new Set(issues)].join("\n"));
} else {
  console.log("No console errors, broken images or horizontal overflow detected.");
}
