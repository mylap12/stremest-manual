import type { APIRoute } from "astro";
import { getMatchesData } from "../../lib/data.server";
import { dayShortET, timeWithZoneET } from "../../lib/format";
import { leagueLogo } from "../../lib/league-assets";
import { LEAGUES } from "../../lib/leagues";
import { sortMatches } from "../../lib/normalize";
import { matchPath } from "../../lib/slug";

export const GET: APIRoute = async () => {
  const { matches } = await getMatchesData();
  const leagueEntries = LEAGUES.map((league) => ({
    type: "league",
    title: league.h1,
    subtitle: `${league.sport} · League page`,
    url: `/league/${league.slug}/`,
    logo: league.logo,
    keywords: [league.name, league.navLabel, league.shortLabel, league.sport, ...league.searchTerms]
      .join(" ")
      .toLowerCase()
  }));

  const matchEntries = sortMatches(matches).map((match) => ({
    type: "match",
    title: match.title,
    subtitle: `${match.leagueName} · ${dayShortET(match.startTime)} · ${timeWithZoneET(match.startTime)}`,
    url: matchPath(match),
    logo: leagueLogo(match.leagueSlug),
    keywords: [match.title, match.teamA, match.teamB, match.leagueName, match.tag, match.category]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
  }));

  const body = JSON.stringify({ generatedAt: Date.now(), entries: [...leagueEntries, ...matchEntries] });
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300"
    }
  });
};
