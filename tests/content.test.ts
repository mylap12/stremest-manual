import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import rawFeed from "../src/data/last-good.json";
import { LEAGUES, LEAGUE_ALIASES, LEAGUE_BY_SLUG } from "../src/lib/leagues";
import { normalizeMatches, parseParticipants } from "../src/lib/normalize";
import { TEAM_LOGOS, lookupTeamLogo, normalizeTeamKey } from "../src/lib/teams";

const root = path.resolve(__dirname, "..");

describe("league configuration", () => {
  it("has 16 unique canonical pages and no alias collisions", () => {
    expect(LEAGUES).toHaveLength(16);
    expect(new Set(LEAGUES.map((league) => league.slug)).size).toBe(16);
    const slugs = new Set(LEAGUES.map((league) => league.slug));
    expect(new Set(LEAGUE_ALIASES.map((alias) => alias.alias)).size).toBe(LEAGUE_ALIASES.length);
    for (const alias of LEAGUE_ALIASES) {
      expect(slugs.has(alias.alias as never)).toBe(false);
      expect(LEAGUE_BY_SLUG[alias.target]).toBeTruthy();
    }
    expect(LEAGUE_ALIASES.find((alias) => alias.alias === "ncaaf")?.target).toBe("cfb");
    expect(LEAGUE_ALIASES.find((alias) => alias.alias === "awe")?.target).toBe("aew");
    expect(LEAGUE_ALIASES.find((alias) => alias.alias === "mma")?.target).toBe("ufc-mma");
  });

  it("keeps titles, descriptions and H1s unique", () => {
    for (const field of ["title", "description", "h1"] as const) {
      expect(new Set(LEAGUES.map((league) => league[field])).size).toBe(16);
    }
    for (const league of LEAGUES) {
      expect(league.title.length).toBeLessThanOrEqual(70);
      expect(league.description.length).toBeGreaterThan(100);
      expect(league.description.length).toBeLessThanOrEqual(175);
      expect(league.intro.length).toBeGreaterThanOrEqual(2);
      expect(league.faqs.length).toBeGreaterThanOrEqual(3);
      expect(league.facts.length).toBe(3);
      expect(league.title).toContain("StreamEast");
      expect(league.h1).toContain("StreamEast");
    }
  });

  it("references local league logos that exist on disk", () => {
    for (const league of LEAGUES) {
      expect(league.logo.startsWith("/logos/leagues/")).toBe(true);
      expect(league.logo.endsWith(".webp")).toBe(true);
      expect(existsSync(path.join(root, "public", league.logo))).toBe(true);
      expect(league.logoAlt.length).toBeGreaterThan(3);
    }
  });
});

describe("local team logo library", () => {
  const matches = normalizeMatches(rawFeed);

  it("resolves every team in current team-sport fixtures to a local WebP file", () => {
    const missing: string[] = [];
    let checked = 0;
    for (const match of matches) {
      if (!match.teamA || !match.teamB) continue;
      if (match.category === "fight") continue;
      for (const team of [match.teamA, match.teamB]) {
        const logo = lookupTeamLogo(TEAM_LOGOS, team);
        checked += 1;
        if (!logo) {
          missing.push(team);
          continue;
        }
        expect(logo).toMatch(/^\/logos\/teams\/[a-z0-9-]+\.webp$/u);
        expect(existsSync(path.join(root, "public", logo))).toBe(true);
      }
    }
    expect(checked).toBeGreaterThan(100);
    expect(missing).toEqual([]);
  });

  it("never uses ReedStreams image URLs in normalized matches", () => {
    expect(JSON.stringify(matches)).not.toMatch(/api\/images|reedstreams/iu);
  });

  it("normalizes alias keys consistently", () => {
    expect(normalizeTeamKey("Brighton & Hove Albion")).toBe("brighton and hove albion");
    expect(lookupTeamLogo(TEAM_LOGOS, "Brighton & Hove Albion")).toContain("brighton-and-hove-albion");
    expect(lookupTeamLogo(TEAM_LOGOS, "Atl\u00e9tico Madrid")).toBeTruthy();
    expect(lookupTeamLogo(TEAM_LOGOS, "Unlisted Sunday League FC")).toBe("");
  });

  it("has a mapped logo for every feed participant in team-style fixtures", () => {
    const unmatched: string[] = [];
    for (const match of matches) {
      if (!parseParticipants(match.title) || match.leagueSlug === "other") continue;
      for (const name of [match.teamA, match.teamB]) {
        if (!lookupTeamLogo(TEAM_LOGOS, name)) unmatched.push(name);
      }
    }
    expect(unmatched).toEqual([]);
  });
});
