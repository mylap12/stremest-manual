#!/usr/bin/env node
/**
 * Post-build static-site audit. Scans every generated HTML file for:
 *  - exactly one H1, title, meta description and self-referencing canonical
 *  - valid JSON-LD with Organization + WebSite on every indexable page
 *  - BreadcrumbList on league and match pages, SportsEvent on match pages
 *  - noindex rules (only search, 404 and alias redirects may be noindex)
 *  - internal links, images and scripts that resolve to files in dist/
 *  - the homepage article matches the protected word-for-word baseline
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSettings } from "./lib/settings.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const settings = loadSettings();
const ORIGIN = settings.origin;
const escapedOrigin = ORIGIN.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
const errors = [];
const warnings = [];
const fail = (message) => errors.push(message);
const warn = (message) => warnings.push(message);

function walk(dir, extension) {
  const result = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walk(full, extension));
    else if (entry.name.endsWith(extension)) result.push(full);
  }
  return result;
}

function decodeEntities(value) {
  return value
    .replace(/&amp;/gu, "&")
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .replace(/&quot;/gu, '"')
    .replace(/&#39;/gu, "'")
    .replace(/&#x27;/gu, "'");
}

/**
 * Visible text of the homepage article: block boundaries become spaces and
 * inline tags such as <strong> are removed without inserting whitespace, then
 * whitespace collapses exactly as in the protected baseline.
 */
function articleVisibleText(fragment) {
  return decodeEntities(
    fragment
      .replace(/<\/(?:p|h[1-6]|li|tr|td|th|div|section|article|ol|ul|table|thead|tbody|summary)>/giu, " ")
      .replace(/<(?:br|hr)\s*\/?>/giu, " ")
      .replace(/<[^>]+>/gu, "")
  )
    .replace(/\s+/gu, " ")
    .trim();
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "iu"));
  return match ? decodeEntities(match[2] ?? match[3] ?? "") : null;
}

function internalFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split(/[?#]/u)[0]);
  const candidate = path.join(dist, clean.replace(/^\//u, ""));
  if (clean === "/") return path.join(dist, "index.html");
  if (clean.endsWith("/")) return path.join(candidate, "index.html");
  if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  if (existsSync(path.join(candidate, "index.html"))) return path.join(candidate, "index.html");
  return candidate;
}

const htmlFiles = walk(dist, ".html");
const titles = new Map();

// Permanent word-for-word protection for the homepage article. This baseline is
// committed with the project; no Word document is needed at build or deploy time.
const baselinePath = path.join(root, "tests", "fixtures", "article-text.txt");
const articleBaseline = existsSync(baselinePath)
  ? readFileSync(baselinePath, "utf8").replace(/\s+/gu, " ").trim()
  : "";
if (!articleBaseline) fail("tests/fixtures/article-text.txt is missing; the homepage article cannot be verified");

// Brand icons and PWA manifest: every referenced icon must exist as a built file.
const manifest = JSON.parse(readFileSync(path.join(dist, "site.webmanifest"), "utf8"));
if (!Array.isArray(manifest.icons) || manifest.icons.length < 2) fail("site.webmanifest has no app icons");
for (const icon of manifest.icons) {
  const iconPath = typeof icon.src === "string" ? icon.src.split(/[?#]/u)[0] : "";
  if (!iconPath.startsWith("/") || !existsSync(path.join(dist, iconPath.slice(1)))) {
    fail(`site.webmanifest references a missing icon: ${String(icon.src)}`);
  }
  if (!icon.sizes || !icon.type) fail(`site.webmanifest icon is missing sizes/type: ${String(icon.src)}`);
}

for (const file of htmlFiles) {
  const rel = path.relative(dist, file).replace(/\\/gu, "/");
  const html = readFileSync(file, "utf8");

  // Alias redirect pages emitted by Astro.redirect()
  if (/<meta http-equiv="refresh"/iu.test(html) && !/<header/u.test(html)) {
    if (!/noindex/u.test(html)) fail(`${rel}: redirect page is missing noindex`);
    if (!new RegExp(`<link rel="canonical" href="${escapedOrigin}/[a-z0-9/-]*/">`, "u").test(html)) {
      fail(`${rel}: redirect canonical is wrong`);
    }
    continue;
  }

  const is404 = rel === "404.html";
  const isSearch = rel === "search/index.html";
  const isWatch = rel === "watch/index.html";
  const isNoindex = is404 || isSearch || isWatch;

  // Canonical route expected for this file
  let route;
  if (rel === "index.html") route = "/";
  else if (is404) route = "/404.html";
  else if (rel.endsWith("/index.html")) route = `/${rel.slice(0, -"index.html".length)}`;
  else route = `/${rel}`;
  const expectedCanonical = `${ORIGIN}${route}`;

  // Head checks
  const titleMatch = html.match(/<title>([^<]*)<\/title>/u);
  if (!titleMatch || !titleMatch[1].trim()) fail(`${rel}: missing <title>`);
  else {
    const title = decodeEntities(titleMatch[1].trim());
    if (titles.has(title)) warn(`duplicate title "${title}" on ${rel} and ${titles.get(title)}`);
    else titles.set(title, rel);
    if (title.length > 70) warn(`${rel}: title is ${title.length} chars (>70): ${title}`);
  }
  const descTag = html.match(/<meta name="description" content="([^"]*)"/u);
  if (!descTag || descTag[1].trim().length < 50) fail(`${rel}: missing or too-short meta description`);
  else if (decodeEntities(descTag[1]).length > 180) warn(`${rel}: meta description is ${decodeEntities(descTag[1]).length} chars (>180)`);

  const canonical = attr(html.match(/<link rel="canonical"[^>]*>/u)?.[0] ?? "", "href");
  if (canonical !== expectedCanonical) fail(`${rel}: canonical is ${canonical}, expected ${expectedCanonical}`);

  const robots = html.match(/<meta name="robots" content="([^"]*)"/u)?.[1] ?? "";
  if (isNoindex && !robots.includes("noindex")) fail(`${rel}: expected noindex robots`);
  if (!isNoindex && !robots.startsWith("index, follow")) fail(`${rel}: indexable page has wrong robots (${robots || "missing"})`);

  // H1 and image alt checks (strip scripts/styles so JSON-LD text doesn't confuse counts)
  const withoutScripts = html.replace(/<script[\s\S]*?<\/script>/giu, "");
  const h1s = withoutScripts.match(/<h1[\s>]/gu) || [];
  if (h1s.length !== 1) fail(`${rel}: expected exactly one H1, found ${h1s.length}`);
  const imgTags = withoutScripts.match(/<img\b[^>]*>/gu) || [];
  const missingAlt = imgTags.filter((tag) => !/\balt\s*=/u.test(tag));
  if (missingAlt.length) fail(`${rel}: ${missingAlt.length} <img> tag(s) without alt attribute`);
  if (/undefined|\[object Object\]|NaN/u.test(withoutScripts)) fail(`${rel}: output contains undefined/[object Object]/NaN`);

  // JSON-LD checks
  const ldBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gu)].map((match) => match[1]);
  if (ldBlocks.length !== 1) fail(`${rel}: expected exactly one JSON-LD graph, found ${ldBlocks.length}`);
  let graph = [];
  if (ldBlocks.length === 1) {
    try {
      const parsed = JSON.parse(ldBlocks[0]);
      if (parsed["@context"] !== "https://schema.org" || !Array.isArray(parsed["@graph"])) fail(`${rel}: JSON-LD is not an @graph with schema.org context`);
      graph = parsed["@graph"] || [];
    } catch (error) {
      fail(`${rel}: JSON-LD parse error: ${error.message}`);
    }
  }
  const types = graph.map((node) => node["@type"]);
  if (!types.includes("Organization")) fail(`${rel}: Organization schema missing`);
  if (!types.includes("WebSite")) fail(`${rel}: WebSite schema missing`);
  if (!types.includes("WebPage") && !types.includes("CollectionPage") && !types.includes("ProfilePage") && !types.includes("ContactPage") && !types.includes("SearchResultsPage")) {
    fail(`${rel}: primary WebPage schema missing (${types.join(",")})`);
  }
  const org = graph.find((node) => node["@type"] === "Organization") || {};
  if (org["@id"] !== `${ORIGIN}/#organization`) fail(`${rel}: Organization @id is wrong`);
  const logoUrl = org.logo?.url;
  if (logoUrl !== `${ORIGIN}/images/streameast-logo.png`) fail(`${rel}: Organization logo URL is wrong`);

  const isLeaguePage = /^league\/(?!index\.html$)[a-z-]+\/index\.html$/u.test(rel) && !["mma", "ufc", "ncaaf", "awe", "college-football", "football", "formula-1", "formula-one", "motorsports", "college-basketball", "ncaa"].includes(rel.split("/")[1]);
  const isMatchPage = /^matches\/[^/]+\/index\.html$/u.test(rel);
  if (isLeaguePage || isMatchPage) {
    const breadcrumb = graph.find((node) => node["@type"] === "BreadcrumbList");
    if (!breadcrumb) fail(`${rel}: BreadcrumbList schema missing`);
    else {
      const items = breadcrumb.itemListElement || [];
      const expected = isMatchPage ? 4 : 3;
      if (items.length !== expected) fail(`${rel}: breadcrumb has ${items.length} items, expected ${expected}`);
      if (items.some((item, index) => item.position !== index + 1)) fail(`${rel}: breadcrumb positions are not sequential`);
      if (isLeaguePage && items.at(-1)?.item !== expectedCanonical) fail(`${rel}: final breadcrumb URL is not the canonical page`);
      if (isMatchPage) {
        if (items[0]?.item !== `${ORIGIN}/`) fail(`${rel}: breadcrumb does not start at home`);
        if (!new RegExp(`^${escapedOrigin}/league/[a-z0-9-]+/$`, "u").test(items[2]?.item || "")) fail(`${rel}: breadcrumb league URL is wrong`);
        if (items[3]?.item !== expectedCanonical) fail(`${rel}: final breadcrumb URL is not the match page`);
      }
    }
  }
  if (isMatchPage) {
    const event = graph.find((node) => node["@type"] === "SportsEvent");
    if (!event) fail(`${rel}: SportsEvent schema missing`);
    else {
      if (!event.startDate || !event.name || !event.url) fail(`${rel}: SportsEvent missing name/startDate/url`);
      if (event.offers) fail(`${rel}: SportsEvent should not contain offers`);
    }
  }
  const hasBreadcrumbNode = types.includes("BreadcrumbList");
  if (!isLeaguePage && !isMatchPage && !hasBreadcrumbNode && rel !== "index.html" && !is404 && !isWatch) {
    // Static pages except home should also carry breadcrumbs; the noindex /watch/ fallback has no fixed trail.
    if (rel !== "sitemap.xml") fail(`${rel}: static inner page is missing BreadcrumbList`);
  }

  // In-page anchors (table of contents, "View schedule" buttons) must have a target id.
  for (const match of html.matchAll(/\bhref="#([^"]+)"/gu)) {
    const anchor = decodeEntities(match[1]);
    if (!new RegExp(`\\sid="${anchor.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}"`, "u").test(html)) fail(`${rel}: in-page link #${anchor} has no matching id`);
  }

  // Internal links, images, scripts and stylesheets resolve.
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/gu)) {
    const raw = decodeEntities(match[1]).trim();
    if (!raw || raw.startsWith("#") || /^(?:https?:|mailto:|tel:|data:|javascript:)/iu.test(raw) || raw.startsWith("//")) continue;
    const target = internalFile(raw);
    if (!existsSync(target)) fail(`${rel}: broken internal reference ${raw}`);
  }

  // Homepage-specific brand, icon and article assertions
  if (rel === "index.html") {
    // Homepage SEO metadata must exactly match the active site.settings.yml.
    const homepageTitle = decodeEntities(html.match(/<title>([^<]*)<\/title>/u)?.[1] ?? "");
    if (homepageTitle !== settings.homepage.title) {
      fail(`home: <title> does not match site.settings.yml homepage.title (found "${homepageTitle}")`);
    }
    const homepageDescription = decodeEntities(
      html.match(/<meta name="description" content="([^"]*)"/u)?.[1] ?? ""
    );
    if (homepageDescription !== settings.homepage.metaDescription) {
      fail("home: meta description does not match site.settings.yml homepage.meta_description");
    }
    const homepageMetaChecks = [
      ["og:title", "property", settings.homepage.title],
      ["og:description", "property", settings.homepage.metaDescription],
      ["twitter:title", "name", settings.homepage.title],
      ["twitter:description", "name", settings.homepage.metaDescription],
      ["article:published_time", "property", settings.homepage.publishedTime],
      ["article:modified_time", "property", settings.homepage.modifiedTime],
      ["og:updated_time", "property", settings.homepage.updatedTime]
    ];
    for (const [key, attribute, expected] of homepageMetaChecks) {
      const pattern = new RegExp(
        `<meta ${attribute}="${key.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}" content="([^"]*)"`,
        "gu"
      );
      const found = [...html.matchAll(pattern)].map((match) => decodeEntities(match[1]));
      if (found.length !== 1 || found[0] !== expected) {
        fail(`home: ${key} must appear once and match site.settings.yml (found ${found.length} tag(s))`);
      }
    }
    const homepageWebPage = graph.find((node) => node["@type"] === "WebPage");
    if (!homepageWebPage) {
      fail("home: WebPage schema missing for homepage metadata checks");
    } else {
      if (homepageWebPage.name !== settings.homepage.title) fail("home: WebPage.name does not match homepage.title");
      if (homepageWebPage.description !== settings.homepage.metaDescription) {
        fail("home: WebPage.description does not match homepage.meta_description");
      }
      if (homepageWebPage.datePublished !== settings.homepage.publishedTime) {
        fail("home: WebPage.datePublished does not match homepage.published_time");
      }
      if (homepageWebPage.dateModified !== settings.homepage.modifiedTime) {
        fail("home: WebPage.dateModified does not match homepage.modified_time");
      }
    }

    for (const oldAsset of ["/images/streameast-mark.svg", "/images/streameast-logo-256.png"]) {
      if (html.includes(oldAsset)) fail(`home: still references removed old logo asset: ${oldAsset}`);
    }
    for (const requiredIcon of [
      "/favicon.ico",
      "/favicon-32x32.png",
      "/favicon-16x16.png",
      "/apple-touch-icon.png",
      "/site.webmanifest",
      "/images/streameast-mark.webp"
    ]) {
      if (!html.includes(requiredIcon)) fail(`home: missing icon/manifest reference: ${requiredIcon}`);
    }
    const brandMark = html.match(/<img[^>]*class="brand__mark"[^>]*>/u)?.[0] || "";
    if (!brandMark.includes('src="/images/streameast-mark.webp"')) fail("home: footer brand mark does not use the new logo asset");

    const article = html.match(/<article class="home-article" id="guide">([\s\S]*?)<\/article>/u)?.[1] || "";
    if (!article) fail("home: article container missing");
    for (const banned of ["Hero quick navigation buttons", "Then the main category navigation", "Then the main article start", "Meta Description:"]) {
      if (decodeEntities(withoutScripts).includes(banned)) fail(`home: editorial brief line visible: ${banned}`);
    }
    if (/<article class="home-article"[\s\S]*?<a\s/iu.test(article)) fail("home: article still contains a hyperlink");

    // "StreamEast V2 Features" must be rendered as one section with 11 icon cards and real H3 headings.
    const featureCards = article.match(/<li class="feature-card">/gu) || [];
    const featureIcons = article.match(/<span class="feature-card__icon" aria-hidden="true"><svg /gu) || [];
    const featureHeadings = article.match(/<h3 class="feature-card__title">/gu) || [];
    if (!article.includes('<section class="article-features" aria-labelledby="streameast-v2-features">')) {
      fail("home: StreamEast V2 Features section wrapper is missing");
    }
    if (featureCards.length !== 11) fail(`home: expected 11 feature cards, found ${featureCards.length}`);
    if (featureIcons.length !== 11) fail(`home: expected an SVG icon in all 11 feature cards, found ${featureIcons.length}`);
    if (featureHeadings.length !== 11) fail(`home: expected 11 feature H3 headings, found ${featureHeadings.length}`);

    const text = articleVisibleText(article);
    if (text.length < 20000) fail(`home: article text is suspiciously short (${text.length} chars)`);
    if (!text.startsWith("About StreamEast Original Website StreamEast is the best free website")) fail("home: article does not start with the expected H2 text");
    if (!text.endsWith("We do not provide any IPTV playlist.")) fail("home: article does not end with the expected FAQ answer");
    const wrongBrandCasing = [...text.matchAll(/streameast/giu)].filter((match) => match[0] !== "StreamEast");
    if (wrongBrandCasing.length) {
      fail(`home: article contains non-canonical brand casing (${wrongBrandCasing.slice(0, 3).map((match) => match[0]).join(", ")})`);
    }
    if (articleBaseline && text !== articleBaseline) {
      let index = 0;
      while (index < text.length && index < articleBaseline.length && text[index] === articleBaseline[index]) index += 1;
      fail(
        `home: rendered article differs from the protected baseline at character ${index}: expected "${articleBaseline.slice(index, index + 70)}" but found "${text.slice(index, index + 70)}"`
      );
    }
  }
}

// Sitemap paths must all exist and be canonical (already checked by postbuild, repeated here for link parity).
const sitemap = readFileSync(path.join(dist, "sitemap.xml"), "utf8");
const sitemapPaths = new Set(
  [...sitemap.matchAll(new RegExp(`<loc>${escapedOrigin}([^<]*)</loc>`, "gu"))].map((match) => match[1])
);
for (const required of ["/", "/league/", "/league/nfl/", "/league/ufc-mma/", "/league/cfb/", "/league/aew/", "/about/", "/contact/", "/privacy/", "/dmca/", "/terms/"]) {
  if (!sitemapPaths.has(required)) fail(`sitemap: missing required URL ${required}`);
}
if (sitemapPaths.has("/search/")) fail("sitemap: noindex search page must not be listed");
if (sitemapPaths.has("/404.html")) fail("sitemap: 404 page must not be listed");
const homeSitemapMatch = sitemap.match(
  new RegExp(`<loc>${escapedOrigin}/</loc>\\s*<lastmod>([^<]+)</lastmod>`, "u")
);
if (!homeSitemapMatch || homeSitemapMatch[1] !== settings.homepage.modifiedTime) {
  fail(`sitemap: homepage lastmod must match homepage.modified_time (${settings.homepage.modifiedTime})`);
}

console.log(`Scanned ${htmlFiles.length} HTML files, ${titles.size} unique titles, ${sitemapPaths.size} sitemap URLs.`);
if (warnings.length) console.log(`Warnings (${warnings.length}):\n  ${warnings.join("\n  ")}`);
if (errors.length) {
  console.error(`\nValidation failed (${errors.length}):\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
console.log("Static-site audit passed: titles, canonicals, H1s, schema, internal links and article checks are clean.");
