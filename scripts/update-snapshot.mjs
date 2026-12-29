#!/usr/bin/env node
/**
 * Refresh the last-known-good ReedStreams snapshot used when the live feed is
 * temporarily unreachable during a build.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSettings } from "./lib/settings.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outFile = path.join(root, "src", "data", "last-good.json");
const settings = loadSettings();
const endpoints = [
  process.env.REEDSTREAMS_API_URL,
  "https://reedstreams.pk/api/matches/all",
  "https://reedstreams.st/api/matches/all"
].filter(Boolean);

async function fetchFeed(url) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": `StreamEastV2Build/2.0 (+${settings.origin})`
    },
    signal: AbortSignal.timeout(20_000)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Payload is not an array");
  if (data.length === 0) throw new Error("Feed is empty");
  return data;
}

let lastError;
for (const url of endpoints) {
  try {
    const data = await fetchFeed(url);
    const clean = data.filter((m) => m && typeof m === "object" && m.id && Number.isFinite(Number(m.date)));
    if (!clean.length) throw new Error("No valid matches in feed");
    await mkdir(path.dirname(outFile), { recursive: true });
    await writeFile(outFile, JSON.stringify(clean, null, 2) + "\n", "utf8");
    console.log(`Saved ${clean.length} matches from ${url} -> ${path.relative(root, outFile)}`);
    process.exit(0);
  } catch (error) {
    lastError = error;
    console.warn(`Feed failed (${url}): ${error.message}`);
  }
}
console.error(`Could not refresh the ReedStreams snapshot: ${lastError?.message ?? "unknown error"}`);
process.exit(1);
