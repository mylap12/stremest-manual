#!/usr/bin/env node
/**
 * Post-build guardrails. Fails the build if the static output is missing core
 * files or if sitemap.xml contains duplicate, malformed, non-canonical or
 * unsafe URLs. Also prints a compact build summary for the Actions log.
 */
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isEffectiveSnippet, loadSettings } from "./lib/settings.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const settings = loadSettings();
const ORIGIN = settings.origin;

const normalizeForMatch = (value) => String(value).replace(/\s+/gu, " ").trim();

function fail(message) {
  console.error(`\n[postbuild] FAILED: ${message}`);
  process.exit(1);
}

const requiredFiles = [
  "index.html",
  "404.html",
  "CNAME",
  "robots.txt",
  "sitemap.xml",
  "favicon.ico",
  "favicon-16x16.png",
  "favicon-32x32.png",
  "apple-touch-icon.png",
  "android-chrome-192x192.png",
  "android-chrome-512x512.png",
  "site.webmanifest",
  "images/og-default.jpg",
  "images/camron-pfannerstill.webp",
  "images/streameast-logo.png",
  "images/streameast-mark.webp",
  "logos/leagues/nfl.webp",
  "logos/leagues/aew.webp",
  "logos/leagues/golf.webp",
  "logos/leagues/tennis.webp",
  "data/teams.json",
  "data/matches.json",
  "data/search-index.json",
  "data/built-matches.json",
  "watch/index.html",
  "about/index.html",
  "contact/index.html",
  "privacy/index.html",
  "dmca/index.html",
  "terms/index.html",
  "league/index.html",
  "league/nfl/index.html",
  "league/ufc-mma/index.html",
  "schedule/index.html",
  "live/index.html",
  "upcoming/index.html",
  "search/index.html"
];
for (const file of requiredFiles) {
  if (!existsSync(path.join(dist, file))) fail(`missing required output: ${file}`);
}

const cname = (await readFile(path.join(dist, "CNAME"), "utf8")).trim();
if (cname !== settings.domain) fail(`CNAME should contain ${settings.domain}, found "${cname}"`);

const robots = await readFile(path.join(dist, "robots.txt"), "utf8");
if (!robots.includes(`Sitemap: ${ORIGIN}/sitemap.xml`)) fail("robots.txt does not reference the canonical sitemap URL");

const xml = await readFile(path.join(dist, "sitemap.xml"), "utf8");
if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) fail("sitemap.xml is missing the XML declaration");
if (!xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')) fail("sitemap.xml has the wrong urlset namespace");
if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u.test(xml)) fail("sitemap.xml contains characters forbidden in XML 1.0");

const urlEntries = [
  ...xml.matchAll(
    /<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>\s*<changefreq>([^<]+)<\/changefreq>\s*<\/url>/gu
  )
].map((match) => ({ loc: match[1], lastmod: match[2], changefreq: match[3] }));
if (urlEntries.length === 0) fail("sitemap.xml contains no valid <url> entries");
if (urlEntries.length !== (xml.match(/<url>/gu) || []).length) fail("sitemap.xml has a malformed <url> entry");
if (urlEntries.length > 45_000) fail("sitemap.xml is approaching the 50,000 URL limit; split it into a sitemap index");

const seen = new Set();
const forbiddenPaths = [/^\/search\//u, /^\/404\.html$/u, /^\/data\//u, /^\/league\/(?:mma|ufc|ncaaf|awe|football|formula-1)\/$/u];
for (const { loc, lastmod, changefreq } of urlEntries) {
  if (seen.has(loc)) fail(`duplicate URL in sitemap: ${loc}`);
  seen.add(loc);
  if (!loc.startsWith(`${ORIGIN}/`)) fail(`URL is not on the canonical origin: ${loc}`);
  if (/[?#]/u.test(loc)) fail(`URL contains a query string or fragment: ${loc}`);
  if (loc !== ORIGIN && !loc.endsWith("/")) fail(`URL is missing its trailing slash: ${loc}`);
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(lastmod)) fail(`sitemap URL has an invalid lastmod date: ${loc}`);
  if (!["daily", "weekly", "monthly"].includes(changefreq)) fail(`sitemap URL has an unexpected changefreq: ${loc}`);
  const locPath = loc.slice(ORIGIN.length);
  if (!/^\/[a-z0-9\-/.]*$/u.test(locPath)) fail(`URL path contains unsupported characters: ${loc}`);
  try {
    if (decodeURIComponent(locPath) !== locPath) fail(`URL path is unexpectedly percent-encoded: ${loc}`);
  } catch {
    fail(`URL path is not decodable: ${loc}`);
  }
  if (forbiddenPaths.some((pattern) => pattern.test(locPath))) fail(`non-indexable URL found in sitemap: ${loc}`);
  const outputFile = locPath === "/" ? "index.html" : path.join(locPath.slice(1), "index.html");
  if (!existsSync(path.join(dist, outputFile))) fail(`sitemap URL has no matching built page (${outputFile}): ${loc}`);
}

const redirectChecks = [
  ["league/mma/index.html", "/league/ufc-mma/"],
  ["league/ufc/index.html", "/league/ufc-mma/"],
  ["league/ncaaf/index.html", "/league/cfb/"],
  ["league/awe/index.html", "/league/aew/"],
  ["league/college-basketball/index.html", "/league/ncaab/"],
  ["fullschedule/index.html", "/schedule/"],
  ["player/index.html", "/schedule/"]
];
for (const [file, target] of redirectChecks) {
  const full = path.join(dist, file);
  if (!existsSync(full)) fail(`missing alias redirect: ${file}`);
  const html = await readFile(full, "utf8");
  if (!html.includes(`url=${target}`)) fail(`alias redirect ${file} does not point to ${target}`);
  if (!html.includes("noindex")) fail(`alias redirect ${file} should be noindex`);
}

// Custom scripts from site.settings.yml: enabled Histats/custom snippets must
// appear on every rendered page in their chosen placement, while enabled
// pop-under must appear on every rendered page EXCEPT the homepage. Disabled
// snippets must stay out of the output, and snippets must never leak into
// client JavaScript bundles.
const { readdir } = await import("node:fs/promises");
async function findHtmlFiles(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await findHtmlFiles(full)));
    else if (entry.name.endsWith(".html")) found.push(full);
  }
  return found;
}
function placementRegion(html, placement) {
  if (placement === "head") {
    const end = html.indexOf("</head>");
    return end === -1 ? "" : html.slice(0, end);
  }
  const bodyOpen = /<body\b[^>]*>/iu.exec(html);
  if (!bodyOpen) return "";
  const start = bodyOpen.index + bodyOpen[0].length;
  if (placement === "body_start") {
    const marker = html.indexOf("skip-link", start);
    return html.slice(start, marker === -1 ? start : marker);
  }
  const footerEnd = html.lastIndexOf("</footer>");
  const bodyEnd = html.lastIndexOf("</body>");
  if (bodyEnd === -1) return "";
  return html.slice(footerEnd === -1 ? start : footerEnd + "</footer>".length, bodyEnd);
}

const htmlFiles = await findHtmlFiles(dist);
let renderedPages = 0;
let homepage = "";
for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  const isRedirect = /<meta http-equiv="refresh"/iu.test(html) && !/<header/u.test(html);
  if (isRedirect) continue;
  renderedPages += 1;
  const rel = path.relative(dist, file).replace(/\\/gu, "/");
  const normalizedHtml = normalizeForMatch(html);
  const isHomepage = rel === "index.html";
  if (isHomepage) homepage = normalizedHtml;

  for (const entry of settings.scriptEntries) {
    if (entry.name === "popunder" && isHomepage) {
      if (normalizedHtml.includes(normalizeForMatch(entry.code))) {
        fail("enabled popunder script must not be injected into the homepage (index.html)");
      }
      continue;
    }
    const region = normalizeForMatch(placementRegion(html, entry.placement));
    if (!region.includes(normalizeForMatch(entry.code))) {
      fail(`enabled ${entry.name} script (${entry.placement}) is missing from ${rel}`);
    }
  }
  for (const [name, block] of Object.entries({ popunder: settings.popunder, histats: settings.histats })) {
    if (!block.enabled && isEffectiveSnippet(block.code) && normalizedHtml.includes(normalizeForMatch(block.code))) {
      fail(`disabled ${name} code was unexpectedly injected into ${rel}`);
    }
  }
}
if (renderedPages === 0 || !homepage) fail("no rendered HTML pages found for script injection checks");

const astroDir = path.join(dist, "_astro");
if (existsSync(astroDir) && settings.scriptEntries.length) {
  const bundleFiles = (await readdir(astroDir)).filter((name) => name.endsWith(".js"));
  const bundleText = normalizeForMatch(
    (await Promise.all(bundleFiles.map((name) => readFile(path.join(astroDir, name), "utf8")))).join("\n")
  );
  for (const entry of settings.scriptEntries) {
    if (bundleText.includes(normalizeForMatch(entry.code))) {
      fail(`${entry.name} snippet leaked into the client JavaScript bundle`);
    }
  }
}
const assets = existsSync(astroDir) ? await readFileSummary(astroDir) : { count: 0, bytes: 0 };
async function readFileSummary(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  let bytes = 0;
  let count = 0;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const info = await stat(path.join(dir, entry.name));
    bytes += info.size;
    count += 1;
  }
  return { count, bytes };
}

console.log(
  `[postbuild] OK — ${urlEntries.length} sitemap URLs validated, ${redirectChecks.length} alias redirects checked, ${renderedPages} pages script-checked, _astro assets ${astroAssetsLabel(assets)}.`
);
function astroAssetsLabel(info) {
  return `${info.count} files / ${(info.bytes / 1024).toFixed(1)} KB`;
}
