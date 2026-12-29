/**
 * Server/build-time data access. Always prefers the live ReedStreams feed and
 * falls back to the committed last-known-good snapshot if the feed is down or
 * returns something unusable. Never throws during a build.
 */
import snapshot from "../data/last-good.json";
import { normalizeMatches, sortMatches, type Match } from "./normalize";
import { API, SITE } from "./site";

export interface MatchesResult {
  matches: Match[];
  source: "live" | "snapshot";
  fetchedAt: number;
  origin?: string;
  warning?: string;
}

let cached: Promise<MatchesResult> | null = null;

function fromSnapshot(warning: string): MatchesResult {
  const matches = normalizeMatches(snapshot as unknown);
  return {
    matches: sortMatches(matches),
    source: "snapshot",
    fetchedAt: Date.now(),
    warning
  };
}

async function fetchFeed(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": `StreamEastV2Build/2.0 (+${SITE.url})`
    },
    signal: AbortSignal.timeout(15_000)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function load(): Promise<MatchesResult> {
  if (process.env.STREAMEAST_OFFLINE === "1") {
    return fromSnapshot("STREAMEAST_OFFLINE=1 — using committed snapshot");
  }

  const origins = [API.primaryOrigin, API.fallbackOrigin];
  const errors: string[] = [];

  for (const origin of origins) {
    try {
      const payload = await fetchFeed(`${origin}${API.matchesPath}`);
      const matches = normalizeMatches(payload);
      if (!matches.length) throw new Error("feed returned no usable matches");
      console.log(`[data] Loaded ${matches.length} matches from ${origin}`);
      return {
        matches: sortMatches(matches),
        source: "live",
        fetchedAt: Date.now(),
        origin
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${origin}: ${message}`);
      console.warn(`[data] Feed attempt failed — ${origin}: ${message}`);
    }
  }

  const warning = `All live feed attempts failed (${errors.join("; ")}); using committed snapshot.`;
  console.warn(`[data] ${warning}`);
  return fromSnapshot(warning);
}

/** Cached for the lifetime of a build/dev process unless force is set. */
export function getMatchesData(force = false): Promise<MatchesResult> {
  if (!cached || force) cached = load();
  return cached;
}

export async function getMatches(): Promise<Match[]> {
  return (await getMatchesData()).matches;
}

/** Compact client-facing data snapshot written to /data/matches.json at build. */
export function publicMatch(match: Match): Match {
  return match;
}
