import { describe, expect, it } from "vitest";
import rawFeed from "../src/data/last-good.json";
import { classifyLeague } from "../src/lib/classify";
import { normalizeMatches } from "../src/lib/normalize";
import type { RawMatch } from "../src/lib/normalize";

describe("classifyLeague", () => {
  const cases: Array<[string, Partial<RawMatch>, string]> = [
    ["NFL", { league_id: "nfl", league_name: "NFL", category: "american-football", title: "New York Giants at Detroit Lions" }, "nfl"],
    ["NBA", { league_id: "nba", league_name: "NBA", category: "basketball", title: "Boston Celtics vs New York Knicks" }, "nba"],
    ["WNBA is not NBA", { league_id: "wnba", league_name: "WNBA", category: "basketball", title: "New York Liberty vs Las Vegas Aces" }, "wnba"],
    ["NHL", { league_id: "nhl", league_name: "NHL", category: "hockey", title: "Edmonton Oilers vs Florida Panthers" }, "nhl"],
    ["MLB", { league_id: "mlb", league_name: "MLB", category: "baseball", title: "Yankees vs Red Sox" }, "mlb"],
    ["College football feed id", { league_id: "ncaa-football", league_name: "NCAA College Football", tag: "College Football", category: "american-football", title: "Duke at Arizona" }, "cfb"],
    ["College football alt id", { league_id: "college-football", league_name: "CFB", category: "american-football", title: "Oregon at Ohio State" }, "cfb"],
    ["College basketball feed id", { league_id: "college-basketball", league_name: "College Basketball", category: "basketball", title: "Duke vs Kansas" }, "ncaab"],
    ["Soccer category football", { league_id: "premier-league", league_name: "English Premier League", category: "football", title: "Arsenal vs Chelsea" }, "soccer"],
    ["Soccer category soccer", { league_id: "mls", league_name: "MLS", category: "soccer", title: "Inter Miami vs LA Galaxy" }, "soccer"],
    ["UFC", { league_id: "ufc", league_name: "UFC", category: "fight", title: "UFC 320" }, "ufc-mma"],
    ["MMA feed id", { league_id: "mma", league_name: "Mixed Martial Arts", category: "fight", title: "UFC Fight Night" }, "ufc-mma"],
    ["Boxing", { league_id: "boxing", league_name: "Boxing", category: "fight", title: "Heavyweight Title Fight" }, "boxing"],
    ["WWE", { league_id: "wwe", league_name: "WWE", tag: "Wrestling", category: "fight", title: "WWE Friday Night Smackdown" }, "wwe"],
    ["AEW", { league_id: "aew", league_name: "All Elite Wrestling", tag: "Wrestling", category: "fight", title: "AEW Wednesday Night Dynamite" }, "aew"],
    ["TNA must not be filed as MMA", { league_id: "mma", league_name: "Mixed Martial Arts", tag: "Wrestling", category: "fight", title: "TNA Impact" }, "other"],
    ["F1 category", { league_id: "f1", league_name: "Formula 1", category: "motor-sports", title: "Monaco Grand Prix" }, "f1"],
    ["NASCAR via motorsport", { league_id: "nascar", league_name: "NASCAR Cup Series", category: "motor-sports", title: "Daytona 500" }, "f1"],
    ["Golf", { league_id: "pga", league_name: "PGA Tour", category: "golf", title: "The Masters" }, "golf"],
    ["Tennis", { league_id: "atp", league_name: "ATP Tour", category: "tennis", title: "Wimbledon" }, "tennis"],
    ["Darts", { league_id: "darts", league_name: "PDC Darts", category: "darts", title: "World Championships" }, "other"],
    ["NBL", { league_id: "nbl", league_name: "NBL Basketball", category: "basketball", title: "Sydney Kings vs Melbourne United" }, "other"],
    ["Unknown", {}, "other"]
  ];

  it.each(cases)("%s", (_label, raw, expected) => {
    const match = {
      leagueId: raw.league_id ?? "",
      leagueName: raw.league_name ?? "",
      tag: raw.tag ?? "",
      category: raw.category ?? "",
      title: raw.title ?? ""
    };
    expect(classifyLeague(match)).toBe(expected);
  });

  it("assigns every match in the committed feed to a valid fixed page", () => {
    const matches = normalizeMatches(rawFeed);
    expect(matches.length).toBe(rawFeed.length);
    const allowed = new Set([
      "nfl", "nba", "nhl", "mlb", "cfb", "soccer", "ufc-mma", "boxing", "wwe", "f1", "wnba", "ncaab", "aew", "golf", "tennis", "other"
    ]);
    for (const match of matches) expect(allowed.has(match.leagueSlug)).toBe(true);

    const bySlug = new Map<string, number>();
    for (const match of matches) bySlug.set(match.leagueSlug, (bySlug.get(match.leagueSlug) ?? 0) + 1);
    expect(bySlug.get("nfl")).toBeGreaterThan(10);
    expect(bySlug.get("nba")).toBeGreaterThan(8);
    expect(bySlug.get("soccer")).toBeGreaterThan(30);
    expect(bySlug.get("cfb")).toBeGreaterThan(5);
    expect(bySlug.get("ncaab")).toBeGreaterThan(10);
    expect(bySlug.get("wwe")).toBeGreaterThan(0);
    expect(bySlug.get("aew")).toBeGreaterThan(0);
    // TNA is a wrestling show tagged mma in the raw feed; it belongs in Other Sports.
    expect(matches.find((match) => match.id === "tna-impact")?.leagueSlug).toBe("other");
  });
});
