#!/usr/bin/env node
/**
 * Functional smoke test against a local static server on http://127.0.0.1:4321.
 * Covers schedule filters/search, live API refresh and on-demand player resolution.
 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const base = "http://127.0.0.1:4321";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  args: ["--disable-gpu"]
});
const failures = [];
const check = (name, condition, extra = "") => {
  console.log(`${condition ? "PASS" : "FAIL"} ${name}${extra ? ` — ${extra}` : ""}`);
  if (!condition) failures.push(name);
};

const context = await browser.newContext({ viewport: { width: 1360, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

// --- Schedule filters + search ---
await page.goto(`${base}/schedule/`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const visibleCards = () => page.locator(".match-card:not([hidden])").count();
let matchUrl = await page.locator(".match-card.is-upcoming .match-card__link, .match-card.is-live .match-card__link").first().getAttribute("href");
if (!matchUrl) matchUrl = await page.locator(".match-card__link").first().getAttribute("href");
const initialCount = await visibleCards();
check("initial schedule renders all cards", initialCount > 100, `${initialCount} cards`);
check("no score is rendered for an upcoming match", (await page.locator('.match-card[data-status="upcoming"] .match-card__score').count()) === 0);
check("upcoming cards show vs instead of 0-0", (await page.locator('.match-card[data-status="upcoming"] .match-card__vs').count()) > 0);

await page.locator('[data-filter="upcoming"]').click();
const upcomingVisible = await visibleCards();
check("upcoming filter narrows the board", upcomingVisible > 0 && upcomingVisible <= initialCount, `${upcomingVisible} cards`);
check("upcoming filter marks its button pressed", (await page.locator('[data-filter="upcoming"]').getAttribute("aria-pressed")) === "true");

await page.locator('[data-filter="finished"]').click();
const finalVisible = await visibleCards();
check("final filter shows finished events only", (await page.locator('.match-card:not([hidden])[data-status="finished"]').count()) === finalVisible);

await page.locator('[data-filter="live"]').click();
const liveVisible = await visibleCards();
if (liveVisible === 0) {
  check("empty filter reveals the empty state", await page.locator("[data-empty]").isVisible());
  check("empty filter hides day groups", !(await page.locator("[data-groups]").isVisible()));
} else {
  check("live filter shows only live cards", (await page.locator('.match-card:not([hidden])[data-status="live"]').count()) === liveVisible);
}

await page.locator('[data-filter="all"]').click();
await page.locator("[data-schedule-search]").fill("lakers");
await page.waitForTimeout(150);
const lakers = await visibleCards();
check("team search filters cards", lakers > 0 && lakers < initialCount, `${lakers} cards for "lakers"`);
const dayCountsMatch = await page.evaluate(() =>
  Array.from(document.querySelectorAll(".match-day:not([hidden])")).every((day) => {
    const n = day.querySelectorAll(".match-card:not([hidden])").length;
    return day.querySelector("[data-day-count]")?.textContent?.startsWith(String(n));
  })
);
check("visible day counters track filtered cards", dayCountsMatch);
await page.locator("[data-schedule-search]").fill("zzzz-no-such-team");
await page.waitForTimeout(150);
check("no-result search shows the empty state", (await visibleCards()) === 0 && (await page.locator("[data-empty]").isVisible()));
await page.locator("[data-schedule-search]").fill("");
await page.waitForTimeout(150);
check("clearing search restores cards", (await visibleCards()) === initialCount);

// --- Live API refresh ---
const refreshResponse = page
  .waitForResponse((response) => /\/api\/matches\/all/u.test(response.url()) && response.request().method() === "GET", { timeout: 25000 })
  .catch(() => null);
await page.locator("[data-refresh]").click();
const response = await refreshResponse;
await page.waitForTimeout(900);
const updatedText = (await page.locator("[data-updated]").textContent()) || "";
check("client reaches a ReedStreams API origin", Boolean(response), response ? `${response.status()} ${new URL(response.url()).origin}` : "no response");
check("refresh restores the dom from the feed", (await visibleCards()) > 100, `${await visibleCards()} cards`);
check("updated label returns to a schedule timestamp", /Schedule updated \d{1,2}:\d{2} (AM|PM) ET/u.test(updatedText), updatedText.trim());

// --- League page filter scope + counts ---
await page.goto(`${base}/league/nba/`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const nbaAll = await page.locator('[data-count="all"]').textContent();
const nbaCards = await visibleCards();
check("NBA league page lists only NBA matches", nbaCards === Number(nbaAll) && nbaCards > 5, `${nbaCards} cards`);
check("NBA league page has no NFL cards", (await page.locator('.match-card[data-league="nfl"]').count()) === 0);
await page.locator("[data-schedule-search]").fill("celtics");
await page.waitForTimeout(150);
check("league search works within the league", (await visibleCards()) > 0 && (await visibleCards()) < nbaCards);

// --- Search page ---
await page.goto(`${base}/search/?q=arsenal`, { waitUntil: "domcontentloaded" });
await page.waitForSelector(".search-result", { timeout: 8000 });
const searchResults = await page.locator(".search-result").count();
check("search page renders results for a deep-linked query", searchResults >= 2, `${searchResults} results`);
const firstResultText = (await page.locator(".search-result").first().textContent()) || "";
check("search results include Arsenal", /arsenal/iu.test(firstResultText));

// --- 404 content ---
await page.goto(`${base}/404.html`, { waitUntil: "domcontentloaded" });
check("404 page has a helpful heading", /could not be found/iu.test((await page.locator("h1").textContent()) || ""));

// --- Player resolution on demand ---
const pcontext = await browser.newContext({ viewport: { width: 1360, height: 900 } });
const p = await pcontext.newPage();
const streamRequests = [];
p.on("request", (request) => {
  if (/\/api\/stream\//u.test(request.url())) streamRequests.push(request.url());
});
if (!matchUrl) {
  check("a match page is available for player testing", false);
} else {
await p.goto(`${base}${matchUrl}`, { waitUntil: "domcontentloaded" });
await p.waitForTimeout(600);
check("player loads no stream API calls before interaction", streamRequests.length === 0);
check("iframe has no src before interaction", !(await p.locator("[data-frame]").getAttribute("src")));
await p.locator("[data-play]").click();
await p.waitForFunction(
  () => document.querySelectorAll(".server-btn").length > 0 || !document.querySelector(".player__overlay")?.classList.contains("is-hidden") && /No working|Could not/u.test(document.querySelector(".player__overlay")?.textContent || ""),
  null,
  { timeout: 30000 }
).catch(() => null);
await p.waitForTimeout(1200);
const serverCount = await p.locator(".server-btn").count();
const overlayText = (await p.locator("[data-overlay]").textContent())?.trim() || "";
const iframeSrc = await p.locator("[data-frame]").getAttribute("src");
check("player calls /api/stream on click", streamRequests.length > 0, `${streamRequests.length} request(s)`);
check("player lists at least one server", serverCount > 0, `${serverCount} server button(s); overlay="${overlayText.slice(0, 80)}"`);
check("player assigns an https embed URL to the iframe", Boolean(iframeSrc && iframeSrc.startsWith("https://")), iframeSrc || "none");
if (serverCount > 1) {
  await p.locator(".server-btn").nth(1).click();
  await p.waitForTimeout(350);
  check("switching servers selects the second button", (await p.locator(".server-btn").nth(1).getAttribute("aria-pressed")) === "true");
}
}

// --- Homepage search suggestions (combobox) ---
const hcontext = await browser.newContext({ viewport: { width: 1360, height: 900 } });
const h = await hcontext.newPage();
const heroErrors = [];
h.on("pageerror", (error) => heroErrors.push(error.message));
const heroInput = h.locator("#hero-search-input");
const goHome = async () => {
  await h.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await h.waitForTimeout(450);
};
await goHome();
check("suggestions stay closed before typing", await h.locator("[data-hero-panel]").isHidden());
await heroInput.fill("ars");
await h.waitForSelector(".hero-suggestion", { timeout: 6000 });
const arsTitles = await h.locator(".hero-suggestion__title").allTextContents();
check("hero search shows live suggestions while typing", arsTitles.length >= 3, arsTitles.join(" | "));
check("suggestion prefix matching ignores mid-word noise", !arsTitles.some((title) => /bears|cougars/iu.test(title)) && arsTitles[0].includes("Arsenal"));
check("combobox reports expanded state", (await heroInput.getAttribute("aria-expanded")) === "true");
await h.keyboard.press("ArrowDown");
check("ArrowDown highlights the first suggestion", (await heroInput.getAttribute("aria-activedescendant")) === "hero-suggestion-0");
await h.keyboard.press("ArrowDown");
check("second ArrowDown moves the active suggestion", (await heroInput.getAttribute("aria-activedescendant")) === "hero-suggestion-1");
await h.keyboard.press("Escape");
check("Escape closes suggestions and keeps focus", (await h.locator("[data-hero-panel]").isHidden()) && (await heroInput.evaluate((el) => document.activeElement === el)));
await heroInput.fill("zzzz");
await h.waitForTimeout(350);
check("no-result query shows helper text", await h.locator("[data-hero-empty]").isVisible());
check("See all results link carries the query", (await h.locator("[data-hero-all]").getAttribute("href")) === "/search/?q=zzzz");
await h.locator("[data-hero-all]").click();
await h.waitForLoadState("domcontentloaded");
await h.waitForTimeout(350);
check("See all results opens the search page", new URL(h.url()).pathname === "/search/" && new URL(h.url()).searchParams.get("q") === "zzzz");
await goHome();
await heroInput.fill("lakers");
await h.waitForSelector(".hero-suggestion", { timeout: 6000 });
await h.waitForTimeout(200);
await h.locator(".hero-suggestion").first().click();
await h.waitForLoadState("domcontentloaded");
await h.waitForTimeout(300);
check("clicking a suggestion opens the match page", /\/matches\/.+-houston-rockets-vs-los-angeles-lakers\/$/u.test(new URL(h.url()).pathname));
check("clicked suggestion page shows the match", /Los Angeles Lakers/iu.test((await h.locator("h1").textContent()) || ""));
await goHome();
await heroInput.fill("nba");
await h.waitForSelector(".hero-suggestion", { timeout: 6000 });
await h.locator(".home-hero__lead").click();
check("clicking outside closes suggestions", await h.locator("[data-hero-panel]").isHidden());
check("no uncaught page errors in homepage search", heroErrors.length === 0, heroErrors.slice(0, 2).join(" | "));

// --- Homepage quick links on small screens ---
const mcontext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await mcontext.newPage();
await mp.bringToFront();
await mp.goto(`${base}/`, { waitUntil: "domcontentloaded" });
await mp.waitForTimeout(500);
const quickStart = await mp.evaluate(() => {
  const scroller = document.querySelector(".home-hero .quick-nav__links");
  const chips = [...document.querySelectorAll(".home-hero .quick-nav__link")];
  const first = chips[0].getBoundingClientRect();
  scroller.scrollLeft = 99999;
  const last = chips.at(-1).getBoundingClientRect();
  const reachable = last.left >= 0 && last.right <= window.innerWidth + 1;
  scroller.scrollLeft = 0;
  return {
    chipHeight: Math.round(first.height),
    chipFont: parseFloat(getComputedStyle(chips[0]).fontSize),
    scrollable: scroller.scrollWidth > scroller.clientWidth + 20,
    reachable,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  };
});
check("quick link buttons are larger", quickStart.chipHeight >= 36 && quickStart.chipFont >= 14, `${quickStart.chipHeight}px tall, ${quickStart.chipFont}px font`);
check("mobile quick links scroll horizontally without page overflow", quickStart.scrollable && quickStart.reachable && quickStart.overflow === 0);
await mp.waitForTimeout(2400);
const autoScroll = await mp.evaluate(() => Math.round(document.querySelector(".home-hero .quick-nav__links").scrollLeft));
check("mobile quick links glide automatically (right-to-left)", autoScroll > 5, `${autoScroll}px scrolled`);
await mp.locator(".home-hero .quick-nav__links").dispatchEvent("pointerdown");
const pausedAt = await mp.evaluate(() => Math.round(document.querySelector(".home-hero .quick-nav__links").scrollLeft));
await mp.waitForTimeout(700);
const stillAt = await mp.evaluate(() => Math.round(document.querySelector(".home-hero .quick-nav__links").scrollLeft));
check("touching or dragging pauses the quick-link glide", stillAt === pausedAt, `${pausedAt} -> ${stillAt}`);
await mp.locator(".home-hero .quick-nav__links").dispatchEvent("pointerup");
await mcontext.close();

// --- Build-independent live fallback player (/watch/) ---
const feed = await (await fetch(`${base}/data/matches.json`)).json();
const sample =
  feed.matches.find((m) => /^[a-z0-9-]+$/u.test(m.id) && m.id.length <= 90 && m.sources.length > 0) ||
  feed.matches[0];
if (!sample) {
  check("a match is available for fallback-player tests", false);
} else {
  const emptyManifest = JSON.stringify({ generatedAt: Date.now(), paths: [] });
  const watchContext = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const wp = await watchContext.newPage();
  const watchErrors = [];
  wp.on("pageerror", (error) => watchErrors.push(error.message));

  // Built match: /watch/ immediately redirects to its permanent page.
  await wp.goto(`${base}/watch/?id=${encodeURIComponent(sample.id)}`, { waitUntil: "domcontentloaded" });
  await wp.waitForURL(/\/matches\//u, { timeout: 12000 }).catch(() => null);
  check("fallback route redirects to an existing static match page", /\/matches\/\d{4}-\d{2}-\d{2}-/u.test(new URL(wp.url()).pathname), wp.url());

  // Missing static page: simulate an empty build manifest so /watch/ renders live.
  await wp.route("**/data/built-matches.json", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: emptyManifest })
  );
  await wp.goto(`${base}/watch/?id=${encodeURIComponent(sample.id)}`, { waitUntil: "domcontentloaded" });
  await wp.waitForSelector("[data-player]", { timeout: 12000 });
  check("fallback player renders a match that has no static page yet", ((await wp.locator("h1").textContent()) || "").trim() === sample.title);
  check("fallback player explains that it is a live fallback page", (await wp.locator(".side-card", { hasText: "Live fallback page" }).count()) === 1);
  await wp.locator("[data-play]").click();
  await wp
    .waitForFunction(
      () => {
        const overlay = document.querySelector("[data-overlay]");
        return document.querySelectorAll(".server-btn").length > 0 || /No working|Could not/u.test(overlay?.textContent || "");
      },
      null,
      { timeout: 25000 }
    )
    .catch(() => null);
  await wp.waitForTimeout(700);
  check("fallback player resolves stream servers on demand", (await wp.locator(".server-btn").count()) > 0, `${await wp.locator(".server-btn").count()} server(s)`);
  check("fallback player loads the resolved embed in its iframe", ((await wp.locator("[data-frame]").getAttribute("src")) || "").startsWith("https://"));
  check("no uncaught errors in the fallback player", watchErrors.length === 0, watchErrors.slice(0, 2).join(" | "));

  // Schedule refresh: with an empty manifest every refreshed card must use /watch/.
  const refreshPage = await watchContext.newPage();
  await refreshPage.route("**/data/built-matches.json", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: emptyManifest })
  );
  await refreshPage.goto(`${base}/league/nba/`, { waitUntil: "domcontentloaded" });
  await refreshPage.waitForTimeout(500);
  const refreshDone = refreshPage.waitForResponse((response) => /\/api\/matches\/all/u.test(response.url()), { timeout: 25000 }).catch(() => null);
  await refreshPage.locator("[data-refresh]").click();
  await refreshDone;
  await refreshPage.waitForTimeout(800);
  const refreshedHref = await refreshPage.locator(".match-card__link").first().getAttribute("href");
  check("refreshed schedule sends unbuilt matches to /watch/ instead of a missing page", /^\/watch\/\?id=/u.test(refreshedHref || ""), refreshedHref || "none");
  await wp.close();
  await refreshPage.close();
  await watchContext.close();

  // 404 recovery: a missing /matches/... page checks the live feed and forwards
  // to /watch/?id=..., which then lands on the permanent page once it exists.
  if (/^[a-z0-9-]+$/u.test(sample.id) && sample.id.length <= 90 && Array.isArray(sample.sources) && sample.sources.length > 0) {
    const dateKey = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date(sample.startTime));
    const targetPath = `/matches/${dateKey}-${sample.id}/`;
    const notFoundHtml = readFileSync("dist/404.html", "utf8");
    const nctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const np = await nctx.newPage();
    const pattern = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}${targetPath.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}$`, "u");
    const handler = async (route) => {
      await route.fulfill({ status: 404, contentType: "text/html; charset=utf-8", body: notFoundHtml });
      await np.unroute(pattern, handler);
    };
    await np.route(pattern, handler);
    await np.goto(`${base}${targetPath}`, { waitUntil: "domcontentloaded" });
    // The 404 URL and the final match URL share the same pathname, so wait for
    // the real match heading (404 → /watch/ → static match page) instead of URL.
    await np
      .waitForFunction((expected) => document.querySelector("h1")?.textContent?.trim() === expected, sample.title, {
        timeout: 15000
      })
      .catch(() => null);
    const finalPath = new URL(np.url()).pathname;
    const heading = ((await np.locator("h1").first().textContent().catch(() => "")) || "").trim();
    check("404 on a not-yet-built match forwards to the live match", finalPath === targetPath && heading === sample.title, `${finalPath} | ${heading.slice(0, 40)}`);
    await nctx.close();
  }
}

// --- Homepage H1 smart line break across viewports ---
const titleContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
const titlePage = await titleContext.newPage();
const expectedHeading = "StreamEast \u2013 Free Live Sports Streaming";
const titleResults = [];
for (const [width, height] of [
  [320, 700],
  [360, 740],
  [390, 844],
  [430, 932],
  [768, 900],
  [1024, 768],
  [1366, 768],
  [1440, 900]
]) {
  await titlePage.setViewportSize({ width, height });
  await titlePage.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await titlePage.waitForTimeout(220);
  const metrics = await titlePage.evaluate(() => {
    const h1 = document.querySelector("#home-title");
    const spans = [...(h1?.querySelectorAll(".hero-title__line") || [])];
    const container = h1.getBoundingClientRect();
    const fontSize = parseFloat(getComputedStyle(h1).fontSize);
    return {
      text: (h1?.textContent || "").replace(/\s+/gu, " ").trim(),
      containerRight: container.right,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      spans: spans.map((span) => {
        const rect = span.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(span);
        const textRect = range.getBoundingClientRect();
        return {
          text: (span.textContent || "").trim(),
          lines: Math.round(rect.height / (fontSize * 0.95)),
          textRight: textRect.right
        };
      })
    };
  });
  const ok =
    metrics.text === expectedHeading &&
    metrics.spans.length === 2 &&
    metrics.spans[0].text === "StreamEast \u2013 Free" &&
    metrics.spans[1].text === "Live Sports Streaming" &&
    metrics.spans.every((span) => span.lines === 1 && span.textRight <= metrics.containerRight + 0.5) &&
    metrics.overflow === 0;
  titleResults.push({ width, ok, metrics });
}
check(
  "hero H1 breaks cleanly as 'StreamEast – Free' / 'Live Sports Streaming' from 320px to 1440px",
  titleResults.every((result) => result.ok),
  titleResults
    .filter((result) => !result.ok)
    .map((result) => `${result.width}px`)
    .join(", ") || `${titleResults.length} widths checked`
);
await titleContext.close();

await browser.close();
check("no uncaught page errors on main flows", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));
if (failures.length) {
  console.error(`\n${failures.length} functional check(s) failed: ${failures.join(", ")}`);
  process.exit(1);
}
console.log("\nAll functional checks passed.");
