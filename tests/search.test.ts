import { describe, expect, it } from "vitest";
import { searchEntries, type SearchEntry } from "../src/lib/search-index";

const entries: SearchEntry[] = [
  {
    type: "league",
    title: "StreamEast Soccer Live Streams & Schedule",
    subtitle: "Soccer · League page",
    url: "/league/soccer/",
    logo: "/logos/leagues/soccer.webp",
    keywords: "soccer football premier league la liga real madrid arsenal chelsea"
  },
  {
    type: "league",
    title: "StreamEast NBA Live Streams & Schedule",
    subtitle: "Basketball · League page",
    url: "/league/nba/",
    logo: "/logos/leagues/nba.webp",
    keywords: "nba basketball los angeles lakers boston celtics"
  },
  {
    type: "match",
    title: "Arsenal vs. Ipswich Town",
    subtitle: "English Premier League · Sat, Jan 2 · 10:00 AM ET",
    url: "/matches/2027-01-02-arsenal-vs-ipswich-town/",
    logo: "/logos/leagues/soccer.webp",
    keywords: "arsenal vs. ipswich town english premier league football"
  },
  {
    type: "match",
    title: "Fulham vs. Arsenal",
    subtitle: "English Premier League · Wed, Dec 30 · 2:30 PM ET",
    url: "/matches/2026-12-30-fulham-vs-arsenal/",
    logo: "/logos/leagues/soccer.webp",
    keywords: "fulham vs. arsenal english premier league football"
  },
  {
    type: "match",
    title: "Chicago Bears vs. Green Bay Packers",
    subtitle: "NFL · Sun, Jan 3 · 1:00 PM ET",
    url: "/matches/2027-01-03-chicago-bears-vs-green-bay-packers/",
    logo: "/logos/leagues/nfl.webp",
    keywords: "chicago bears vs. green bay packers nfl american football"
  },
  {
    type: "match",
    title: "BYU Cougars at Georgia Bulldogs",
    subtitle: "NCAA College Football · Fri, Jan 1 · 4:00 PM ET",
    url: "/matches/2027-01-01-byu-cougars-at-georgia-bulldogs/",
    logo: "/logos/leagues/cfb.webp",
    keywords: "byu cougars at georgia bulldogs ncaa college football cfb"
  },
  {
    type: "match",
    title: "Texas A&M-Corpus Christi Islanders at Houston Cougars",
    subtitle: "College Basketball · Tue, Dec 29 · 8:00 PM ET",
    url: "/matches/2026-12-29-texas-a-m-corpus-christi-islanders-at-houston-cougars/",
    logo: "/logos/leagues/ncaab.webp",
    keywords: "texas a&m-corpus christi islanders at houston cougars college basketball ncaab"
  }
];

describe("searchEntries", () => {
  it("returns nothing for blank or punctuation-only queries", () => {
    expect(searchEntries(entries, "")).toEqual([]);
    expect(searchEntries(entries, "   ")).toEqual([]);
    expect(searchEntries(entries, "!!!")).toEqual([]);
  });

  it("matches word prefixes and ignores mid-word noise", () => {
    const results = searchEntries(entries, "ars");
    expect(results.map((entry) => entry.title)).toEqual([
      "Arsenal vs. Ipswich Town",
      "Fulham vs. Arsenal",
      "StreamEast Soccer Live Streams & Schedule"
    ]);
    expect(results.some((entry) => /bears|cougars/iu.test(entry.title))).toBe(false);
  });

  it("ranks the league page first for an exact league query", () => {
    const results = searchEntries(entries, "nba");
    expect(results[0].url).toBe("/league/nba/");
    expect(results[0].type).toBe("league");
  });

  it("requires every query word to match", () => {
    const results = searchEntries(entries, "arsenal chelsea");
    expect(results.map((entry) => entry.url)).toEqual(["/league/soccer/"]);
    expect(searchEntries(entries, "arsenal lakers")).toEqual([]);
  });

  it("handles ampersands, punctuation and accents", () => {
    const results = searchEntries(entries, "a&m");
    expect(results[0].url).toContain("texas-a-m-corpus-christi");
    expect(searchEntries(entries, "Texas A&M").length).toBeGreaterThan(0);
    const accented = searchEntries(
      [{ ...entries[0], title: "Atlético Madrid vs. Sevilla", keywords: "atletico madrid sevilla laliga" }],
      "atletico"
    );
    expect(accented).toHaveLength(1);
  });

  it("respects the result limit for hero suggestions", () => {
    expect(searchEntries(entries, "a", 2)).toHaveLength(2);
  });
});
