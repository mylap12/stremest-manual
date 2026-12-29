import type { LeagueSlug } from "./leagues";

/** Lightweight logo lookup safe to import in browser bundles (no league copy). */
export const LEAGUE_LOGOS: Record<LeagueSlug, string> = {
  nfl: "/logos/leagues/nfl.webp",
  nba: "/logos/leagues/nba.webp",
  nhl: "/logos/leagues/nhl.webp",
  mlb: "/logos/leagues/mlb.webp",
  cfb: "/logos/leagues/cfb.webp",
  soccer: "/logos/leagues/soccer.webp",
  "ufc-mma": "/logos/leagues/ufc-mma.webp",
  boxing: "/logos/leagues/boxing.webp",
  wwe: "/logos/leagues/wwe.webp",
  f1: "/logos/leagues/f1.webp",
  wnba: "/logos/leagues/wnba.webp",
  ncaab: "/logos/leagues/ncaab.webp",
  aew: "/logos/leagues/aew.webp",
  golf: "/logos/leagues/golf.webp",
  tennis: "/logos/leagues/tennis.webp",
  other: "/logos/leagues/other.webp"
};

export const LEAGUE_SHORT_LABELS: Record<LeagueSlug, string> = {
  nfl: "NFL",
  nba: "NBA",
  nhl: "NHL",
  mlb: "MLB",
  cfb: "CFB",
  soccer: "Soccer",
  "ufc-mma": "UFC / MMA",
  boxing: "Boxing",
  wwe: "WWE",
  f1: "F1",
  wnba: "WNBA",
  ncaab: "NCAAB",
  aew: "AEW",
  golf: "Golf",
  tennis: "Tennis",
  other: "More Sports"
};

export function leagueLogo(slug: LeagueSlug): string {
  return LEAGUE_LOGOS[slug] ?? LEAGUE_LOGOS.other;
}

export function leagueShortLabel(slug: LeagueSlug): string {
  return LEAGUE_SHORT_LABELS[slug] ?? "Sports";
}
