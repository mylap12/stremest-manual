/**
 * Load and validate site.settings.yml.
 * Shared by Astro config, settings sync, post-build audits, browser QA and tests.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";

export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const DEFAULT_SETTINGS_PATH = path.join(PROJECT_ROOT, "site.settings.yml");
export const PLACEMENTS = ["head", "body_start", "body_end"];

/** Path to the active settings file. STREAMEAST_SETTINGS_FILE is for verification builds. */
export function getSettingsPath() {
  return process.env.STREAMEAST_SETTINGS_FILE
    ? path.resolve(process.env.STREAMEAST_SETTINGS_FILE)
    : DEFAULT_SETTINGS_PATH;
}

/** Remove HTML comments so placeholder-only snippets count as empty. */
export function stripHtmlComments(value) {
  return String(value ?? "").replace(/<!--[\s\S]*?-->/gu, "");
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isEffectiveSnippet(code) {
  return stripHtmlComments(code).trim().length > 0;
}

/** Accept a hostname (optionally pasted as https://host/) and return a lowercase ASCII hostname. */
export function normalizeDomain(input) {
  if (typeof input !== "string" || !input.trim()) {
    throw new Error("domain is required (for example: example.com)");
  }
  let value = input.trim();
  if (/^[a-z][a-z0-9+.-]*:\/\//iu.test(value)) {
    if (!/^https?:\/\//iu.test(value)) {
      throw new Error(`domain must be a hostname only (use https:// only when pasting a full URL): ${input}`);
    }
    let parsed;
    try {
      parsed = new URL(value);
    } catch {
      throw new Error(`domain is not a valid URL/hostname: ${input}`);
    }
    const authority = value.replace(/^https?:\/\//iu, "").split(/[/?#]/u)[0];
    if (
      authority.includes("@") ||
      authority.includes(":") ||
      parsed.username ||
      parsed.password ||
      parsed.port ||
      parsed.search ||
      parsed.hash ||
      (parsed.pathname && parsed.pathname !== "/")
    ) {
      throw new Error("domain must contain only the hostname (no port, path, query or credentials)");
    }
    value = parsed.hostname;
  }
  value = value.replace(/\/+$/u, "").toLowerCase();
  if (value.endsWith(".")) value = value.slice(0, -1);
  if (/[/:?#@\s]/u.test(value)) {
    throw new Error(`domain must be a hostname only (no https://, port or path): ${input}`);
  }
  let hostname;
  try {
    hostname = new URL(`https://${value}`).hostname.toLowerCase();
  } catch {
    throw new Error(`domain is not valid: ${input}`);
  }
  if (!/^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/u.test(hostname)) {
    throw new Error(`domain must be a public hostname such as example.com or www.example.com: ${input}`);
  }
  return hostname;
}

export function normalizeEmail(input) {
  if (typeof input !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(input.trim())) {
    throw new Error("contact_email must be a valid email address");
  }
  return input.trim();
}

function readBoolean(value, label, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "boolean") throw new Error(`${label} must be true or false`);
  return value;
}

function readPlacement(value, label, fallback = "body_end") {
  const placement = value === undefined || value === null ? fallback : String(value).trim();
  if (!PLACEMENTS.includes(placement)) {
    throw new Error(`${label}.placement must be one of: ${PLACEMENTS.join(", ")}`);
  }
  return placement;
}

function readSnippet(value, label) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new Error(`${label} must be text containing raw HTML/JavaScript`);
  return value.trim();
}

function normalizeScriptBlock(raw, key) {
  const block = raw[key];
  if (block !== undefined && block !== null && !isPlainObject(block)) {
    throw new Error(`${key} must be a mapping with enabled, placement and code`);
  }
  const source = isPlainObject(block) ? block : {};
  const enabled = readBoolean(source.enabled, `${key}.enabled`, false);
  const placement = readPlacement(source.placement, key, "body_end");
  const code = readSnippet(source.code, `${key}.code`);
  if (enabled && !isEffectiveSnippet(code)) {
    throw new Error(`${key}.enabled is true but ${key}.code is empty or only contains placeholder comments`);
  }
  return { enabled, placement, code };
}

function readHomepageText(value, label, reason = "is required and must be text") {
  if (typeof value !== "string") throw new Error(`homepage.${label} ${reason}`);
  const text = value.replace(/\s+/gu, " ").trim();
  if (!text) throw new Error(`homepage.${label} cannot be empty`);
  return text;
}

function isValidDateOnly(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function readDateOnly(value, label) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!isValidDateOnly(text)) {
    throw new Error(`homepage.${label} must be a valid date in YYYY-MM-DD format (for example 2026-12-29)`);
  }
  return text;
}

function readDateTime(value, label) {
  const text = typeof value === "string" ? value.trim() : "";
  const pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/u;
  if (!pattern.test(text) || !isValidDateOnly(text.slice(0, 10)) || Number.isNaN(Date.parse(text))) {
    throw new Error(
      `homepage.${label} must be an ISO 8601 date-time with timezone (for example 2026-12-29T15:30:36+00:00)`
    );
  }
  return text;
}

function normalizeHomepage(raw) {
  const block = raw.homepage;
  if (block !== undefined && block !== null && !isPlainObject(block)) {
    throw new Error(
      "homepage must be a mapping with title, meta_description, published_time, modified_time and updated_time"
    );
  }
  const source = isPlainObject(block) ? block : {};
  return {
    title: readHomepageText(source.title, "title"),
    metaDescription: readHomepageText(source.meta_description, "meta_description"),
    publishedTime: readDateOnly(source.published_time, "published_time"),
    modifiedTime: readDateOnly(source.modified_time, "modified_time"),
    updatedTime: readDateTime(source.updated_time, "updated_time")
  };
}

/** Validate and normalize the parsed YAML object. Exported separately so it can be unit tested. */
export function normalizeSettings(raw, options = {}) {
  if (!isPlainObject(raw)) throw new Error("settings file must contain a YAML mapping");
  const source = options.source || "site.settings.yml";
  const domain = normalizeDomain(raw.domain);
  const email = normalizeEmail(raw.contact_email);
  const homepage = normalizeHomepage(raw);
  const popunder = normalizeScriptBlock(raw, "popunder");
  const histats = normalizeScriptBlock(raw, "histats");

  const customRaw = raw.custom_scripts;
  if (customRaw !== undefined && customRaw !== null && !isPlainObject(customRaw)) {
    throw new Error("custom_scripts must be a mapping with head, body_start and body_end");
  }
  const customSource = isPlainObject(customRaw) ? customRaw : {};
  const customScripts = {
    head: readSnippet(customSource.head, "custom_scripts.head"),
    body_start: readSnippet(customSource.body_start, "custom_scripts.body_start"),
    body_end: readSnippet(customSource.body_end, "custom_scripts.body_end")
  };

  const scriptEntries = [];
  if (popunder.enabled) scriptEntries.push({ name: "popunder", placement: popunder.placement, code: popunder.code });
  if (histats.enabled) scriptEntries.push({ name: "histats", placement: histats.placement, code: histats.code });
  for (const placement of PLACEMENTS) {
    if (isEffectiveSnippet(customScripts[placement])) {
      scriptEntries.push({ name: `custom_${placement}`, placement, code: customScripts[placement] });
    }
  }
  const scripts = { head: [], body_start: [], body_end: [] };
  for (const entry of scriptEntries) scripts[entry.placement].push(entry.code);
  const customScriptsEnabled = scriptEntries.some((entry) => entry.name.startsWith("custom_"));

  const origin = `https://${domain}`;
  return {
    source,
    domain,
    host: domain,
    origin,
    url: `${origin}/`,
    email,
    homepage,
    popunder,
    histats,
    customScripts,
    scriptEntries,
    scripts,
    flags: {
      popunder: popunder.enabled,
      histats: histats.enabled,
      customScripts: customScriptsEnabled,
      hasThirdPartyScripts: scriptEntries.length > 0
    }
  };
}

/** Read, parse and validate the active settings file. Throws a readable error on failure. */
export function loadSettings(filePath = getSettingsPath()) {
  const absolutePath = path.resolve(filePath);
  let text;
  try {
    text = readFileSync(absolutePath, "utf8");
  } catch {
    throw new Error(`Cannot read settings file: ${absolutePath}`);
  }
  let parsed;
  try {
    parsed = parseYaml(text);
  } catch (error) {
    throw new Error(`Invalid YAML in ${path.basename(absolutePath)}: ${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    return normalizeSettings(parsed, { source: path.basename(absolutePath) });
  } catch (error) {
    throw new Error(`${path.basename(absolutePath)}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Expected content for generated public files. */
export function generatedPublicFiles(settings) {
  const robots = `User-agent: *\nAllow: /\nDisallow: /search/\nDisallow: /data/\n\nSitemap: ${settings.origin}/sitemap.xml\n`;
  return {
    "public/CNAME": `${settings.domain}\n`,
    "public/robots.txt": robots
  };
}

/** Generated internal JSON modules (public-safe values vs. server-only raw snippets). */
export function generatedSourceFiles(settings) {
  const site = {
    generatedFrom: "site.settings.yml",
    domain: settings.domain,
    host: settings.host,
    origin: settings.origin,
    url: settings.url,
    email: settings.email,
    homepage: settings.homepage,
    flags: settings.flags
  };
  // Pop-under is emitted separately so BaseLayout can exclude it from the
  // homepage while Histats and custom snippets stay sitewide.
  const pageScripts = { head: [], body_start: [], body_end: [] };
  for (const entry of settings.scriptEntries) {
    if (entry.name === "popunder") continue;
    pageScripts[entry.placement].push(entry.code);
  }
  const scripts = {
    generatedFrom: "site.settings.yml",
    head: pageScripts.head,
    body_start: pageScripts.body_start,
    body_end: pageScripts.body_end,
    popunder: settings.popunder.enabled
      ? { placement: settings.popunder.placement, code: settings.popunder.code }
      : null
  };
  return {
    "src/generated/site.json": JSON.stringify(site, null, 2) + "\n",
    "src/generated/scripts.json": JSON.stringify(scripts, null, 2) + "\n"
  };
}
