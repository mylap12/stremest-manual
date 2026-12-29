import { classifyLeague } from "./classify";
import { safeHttpsUrl } from "./format";
import type { LeagueSlug } from "./leagues";

/** Shape returned by ReedStreams /api/matches/all. Extra fields are optional. */
export interface RawSource {
  id?: string | number;
  name?: string;
  source?: string;
  embedUrl?: string;
  streamNo?: number | string;
  quality?: string;
  hd?: boolean;
  referrerPolicy?: string;
}

export interface RawMatch {
  id?: string | number;
  title?: string;
  category?: string;
  league_id?: string;
  league_name?: string;
  tag?: string;
  date?: number | string;
  ends_at?: number | string;
  popular?: boolean;
  league_logo?: string;
  poster?: string;
  league?: { id?: string; name?: string; category?: string; logo?: string };
  sources?: RawSource[];
  scores?: { home?: string | number; away?: string | number; clock?: string } | null;
  venue?: { name?: string; city?: string } | string | null;
  teams?: { home?: { name?: string; badge?: string }; away?: { name?: string; badge?: string } } | null;
}

export interface MatchSource {
  id: string;
  name: string;
  source: string;
  embedUrl: string;
  streamNo: number;
  quality: string;
}

export interface Match {
  id: string;
  title: string;
  category: string;
  leagueId: string;
  leagueName: string;
  tag: string;
  startTime: number;
  endTime: number;
  sources: MatchSource[];
  popular: boolean;
  score: { home: string; away: string; clock: string } | null;
  venue: string;
  leagueSlug: LeagueSlug;
  teamA: string;
  teamB: string;
}

const DEFAULT_DURATION_MS = 150 * 60 * 1000;
const MAX_TITLE_LENGTH = 140;

function cleanText(value: unknown, maxLength = MAX_TITLE_LENGTH): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value)
    .replace(/[\u0000-\u001f\u007f]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
    .slice(0, maxLength);
}

function normalizeTimestamp(value: unknown): number | null {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  // Accept accidental second-based timestamps as well as the feed's milliseconds.
  return number < 100_000_000_000 ? number * 1000 : number;
}

function normalizeSource(raw: RawSource, index: number): MatchSource | null {
  if (!raw || typeof raw !== "object") return null;
  const source = cleanText(raw.source, 60);
  const id = cleanText(raw.id, 180);
  if (!source || !id) return null;

  const name = cleanText(raw.name, 80) || `Server ${index + 1}`;
  let quality = cleanText(raw.quality, 16);
  if (!quality) {
    const match = name.match(/\b(4K|UHD|FHD|HD|SD)\b/iu);
    quality = match ? match[1].toUpperCase() : raw.hd ? "HD" : "";
  }

  return {
    id,
    name,
    source,
    embedUrl: safeHttpsUrl(raw.embedUrl),
    streamNo: Number(raw.streamNo) > 0 ? Number(raw.streamNo) : index + 1,
    quality
  };
}

/** Split team-style titles into two participants for local crest lookup. */
export function parseParticipants(title: string): [string, string] | null {
  const parts = title
    .split(/\s+(?:vs\.?|v\.?)\s+|\s+at\s+|\s+@\s+/iu)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;
  return [parts[0], parts[1]];
}

export function normalizeMatch(raw: RawMatch): Match | null {
  if (!raw || typeof raw !== "object" || raw.id == null) return null;
  const id = cleanText(raw.id, 180);
  if (!id) return null;

  const startTime = normalizeTimestamp(raw.date);
  if (startTime === null) return null;
  let endTime = normalizeTimestamp(raw.ends_at) ?? startTime + DEFAULT_DURATION_MS;
  if (endTime <= startTime) endTime = startTime + DEFAULT_DURATION_MS;

  const title = cleanText(raw.title) || "TBD";
  const category = cleanText(raw.category, 40).toLowerCase() || "other";
  const leagueId = (cleanText(raw.league_id, 80) || cleanText(raw.league?.id, 80)).toLowerCase();
  const leagueName = cleanText(raw.league_name, 80) || cleanText(raw.league?.name, 80) || cleanText(raw.tag, 80);
  const tag = cleanText(raw.tag, 80);

  const rawSources = Array.isArray(raw.sources) ? raw.sources : [];
  const seenSource = new Set<string>();
  const sources = rawSources
    .map((source, index) => normalizeSource(source, index))
    .filter((source): source is MatchSource => {
      if (!source) return false;
      const key = `${source.source}:${source.id}`;
      if (seenSource.has(key)) return false;
      seenSource.add(key);
      return true;
    })
    .sort((a, b) => a.streamNo - b.streamNo);

  const rawScore = raw.scores && typeof raw.scores === "object" ? raw.scores : null;
  const home = rawScore?.home != null ? cleanText(rawScore.home, 12) : "";
  const away = rawScore?.away != null ? cleanText(rawScore.away, 12) : "";
  const score = home !== "" && away !== "" ? { home, away, clock: cleanText(rawScore?.clock, 24) } : null;

  let venue = "";
  if (typeof raw.venue === "string") {
    venue = cleanText(raw.venue, 100);
  } else if (raw.venue && typeof raw.venue === "object") {
    venue = [cleanText(raw.venue.name, 80), cleanText(raw.venue.city, 40)].filter(Boolean).join(", ");
  }

  const participants = parseParticipants(title);
  const leagueSlug = classifyLeague({ leagueId, leagueName, tag, category, title });

  return {
    id,
    title,
    category,
    leagueId,
    leagueName: leagueName || "Other",
    tag,
    startTime,
    endTime,
    sources,
    popular: Boolean(raw.popular),
    score,
    venue,
    leagueSlug,
    teamA: participants?.[0] ?? "",
    teamB: participants?.[1] ?? ""
  };
}

/** Normalize, de-duplicate by event ID and sort into a stable order. */
export function normalizeMatches(payload: unknown): Match[] {
  if (!Array.isArray(payload)) return [];
  const seen = new Set<string>();
  const matches: Match[] = [];
  for (const raw of payload) {
    const match = normalizeMatch(raw as RawMatch);
    if (!match || seen.has(match.id)) continue;
    seen.add(match.id);
    matches.push(match);
  }
  return matches;
}

/** Live first, then upcoming (soonest first), then recently finished. */
export function sortMatches(matches: Match[], now = Date.now()): Match[] {
  const rank = (match: Match) => (now >= match.endTime ? 2 : now >= match.startTime ? 0 : 1);
  return [...matches].sort((a, b) => {
    const rankDiff = rank(a) - rank(b);
    if (rankDiff !== 0) return rankDiff;
    if (rank(a) === 2) return b.startTime - a.startTime;
    return a.startTime - b.startTime || a.title.localeCompare(b.title);
  });
}
