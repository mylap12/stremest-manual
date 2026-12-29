#!/usr/bin/env node
/**
 * Validate site.settings.yml and generate everything derived from it:
 *   public/CNAME
 *   public/robots.txt
 *   src/generated/site.json     (safe public values for src/lib/site.ts)
 *   src/generated/scripts.json  (server-only raw snippets for BaseLayout)
 *
 * Usage:
 *   node scripts/prepare-settings.mjs          # validate + write generated files
 *   node scripts/prepare-settings.mjs --check  # fail if generated files are stale
 *
 * STREAMEAST_SETTINGS_FILE can point at an alternate YAML file for verification builds.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  generatedPublicFiles,
  generatedSourceFiles,
  loadSettings,
  PROJECT_ROOT
} from "./lib/settings.mjs";

const checkOnly = process.argv.includes("--check");

let settings;
try {
  settings = loadSettings();
} catch (error) {
  console.error(`[settings] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

const outputs = {
  ...generatedPublicFiles(settings),
  ...generatedSourceFiles(settings)
};
const stale = [];

for (const [relativePath, content] of Object.entries(outputs)) {
  const target = path.join(PROJECT_ROOT, relativePath);
  if (checkOnly) {
    const current = existsSync(target) ? readFileSync(target, "utf8").replace(/\r\n/gu, "\n") : null;
    if (current !== content) stale.push(relativePath);
  } else {
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content, "utf8");
  }
}

if (checkOnly && stale.length) {
  console.error(`[settings] Generated files are out of date: ${stale.join(", ")}. Run "npm run settings:sync".`);
  process.exit(1);
}

const enabled = settings.scriptEntries.map((entry) => `${entry.name}@${entry.placement}`);
if (checkOnly) {
  console.log(`[settings] In sync: https://${settings.host} (enabled scripts: ${enabled.length ? enabled.join(", ") : "none"}).`);
} else {
  console.log(`[settings] Synced https://${settings.host} -> CNAME, robots.txt, generated config (enabled scripts: ${enabled.length ? enabled.join(", ") : "none"}).`);
}
