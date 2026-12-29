/** Browser-side data helpers shared by schedule boards, the fallback player and 404 recovery. */
import { normalizeMatches, type Match } from "./normalize";
import { API } from "./site";
import { matchPath } from "./slug";
import type { TeamLogoMap } from "./teams";

async function request(url: string, timeoutMs: number, cache: RequestCache = "no-store"): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      mode: "cors",
      cache,
      headers: { Accept: "application/json" },
      signal: controller.signal
    });
  } finally {
    window.clearTimeout(timer);
  }
}

/** Fetch the live ReedStreams feed from the primary origin, then the fallback origin. */
export async function fetchLiveMatches(timeoutMs = 10_000): Promise<Match[]> {
  const errors: string[] = [];
  for (const origin of [API.primaryOrigin, API.fallbackOrigin]) {
    try {
      const response = await request(`${origin}${API.matchesPath}`, timeoutMs);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const matches = normalizeMatches(await response.json());
      if (!matches.length) throw new Error("empty feed");
      return matches;
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  throw new Error(errors.join("; "));
}

/** Local alias -> logo path map (never fetched from ReedStreams). */
export async function fetchTeamLogos(): Promise<TeamLogoMap> {
  try {
    const response = await fetch("/data/teams.json", { cache: "force-cache" });
    if (!response.ok) return {};
    const data = (await response.json()) as { aliases?: TeamLogoMap };
    return data.aliases && typeof data.aliases === "object" ? data.aliases : {};
  } catch {
    return {};
  }
}

/**
 * Set of canonical match paths that exist as static pages in this deployment.
 * Returns null when the manifest cannot be loaded, in which case callers should
 * route refreshed matches to the live fallback player.
 */
export async function fetchBuiltMatchPaths(): Promise<Set<string> | null> {
  try {
    const response = await request("/data/built-matches.json", 8_000, "no-store");
    if (!response.ok) return null;
    const data = (await response.json()) as { paths?: unknown };
    if (!Array.isArray(data.paths)) return null;
    return new Set(data.paths.filter((item): item is string => typeof item === "string"));
  } catch {
    return null;
  }
}

/** Build-time normalized snapshot; used only as a last resort by the fallback player. */
export async function fetchSnapshotMatches(): Promise<Match[]> {
  try {
    const response = await request("/data/matches.json", 8_000, "no-store");
    if (!response.ok) return [];
    const data = (await response.json()) as { matches?: unknown };
    return normalizeMatches(data.matches);
  } catch {
    return [];
  }
}

/** Canonical static page when it is known to exist, otherwise the live fallback player. */
export function matchHref(match: Pick<Match, "id" | "title" | "startTime">, builtPaths: Set<string> | null): string {
  const canonical = matchPath(match);
  if (builtPaths?.has(canonical)) return canonical;
  return `/watch/?id=${encodeURIComponent(match.id)}`;
}
