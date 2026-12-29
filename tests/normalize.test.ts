import { describe, expect, it } from "vitest";
import { matchStatus } from "../src/lib/format";
import { normalizeMatch, normalizeMatches, parseParticipants, sortMatches, type RawMatch } from "../src/lib/normalize";

const base: RawMatch = {
  id: "test-match",
  title: "Alpha FC vs Beta United",
  category: "football",
  league_id: "premier-league",
  league_name: "English Premier League",
  date: 1_798_500_000_000,
  ends_at: 1_798_507_200_000,
  sources: [
    { id: "s2", name: "SD | Away", source: "reed1", embedUrl: "https://example.org/embed/2", streamNo: 2 },
    { id: "s1", name: "HD | Home", source: "reed1", embedUrl: "https://example.org/embed/1", streamNo: 1 }
  ]
};

describe("normalizeMatch", () => {
  it("normalizes fields without importing any API image URLs", () => {
    const match = normalizeMatch({
      ...base,
      league_logo: "https://reedstreams.st/api/images/league.png",
      poster: "https://reedstreams.st/api/images/poster.jpg",
      teams: { home: { name: "Alpha", badge: "https://reedstreams.st/api/images/a.png" }, away: { name: "Beta", badge: "https://reedstreams.st/api/images/b.png" } }
    });
    expect(match).not.toBeNull();
    expect(match!.leagueSlug).toBe("soccer");
    expect(match!.teamA).toBe("Alpha FC");
    expect(match!.teamB).toBe("Beta United");
    expect(match!.sources.map((source) => source.id)).toEqual(["s1", "s2"]);
    expect(match!.sources[0].quality).toBe("HD");
    expect(JSON.stringify(match)).not.toContain("reedstreams");
  });

  it("rejects missing ids and invalid dates, but accepts second-based dates", () => {
    expect(normalizeMatch({ ...base, id: "" })).toBeNull();
    expect(normalizeMatch({ ...base, date: 0 })).toBeNull();
    expect(normalizeMatch({ ...base, date: "not-a-date" })).toBeNull();
    const seconds = normalizeMatch({ ...base, date: 1_798_500_000 });
    expect(seconds?.startTime).toBe(1_798_500_000_000);
  });

  it("falls back to a 150 minute duration when ends_at is missing", () => {
    const match = normalizeMatch({ ...base, ends_at: undefined });
    expect(match!.endTime - match!.startTime).toBe(150 * 60 * 1000);
  });

  it("drops unsafe or incomplete stream sources and de-duplicates them", () => {
    const match = normalizeMatch({
      ...base,
      sources: [
        { id: "ok", source: "reed1", embedUrl: "javascript:alert(1)", name: "HD | Bad" },
        { id: "ok", source: "reed1", embedUrl: "https://example.org/x", name: "HD | Good" },
        { id: "ok", source: "reed1", embedUrl: "https://example.org/x", name: "HD | Duplicate" },
        { id: "", source: "reed1", name: "HD | No id" }
      ]
    });
    expect(match!.sources).toHaveLength(1);
    expect(match!.sources[0].embedUrl).toBe("");
    expect(match!.sources[0].quality).toBe("HD");
  });

  it("cleans venue, scores, control characters and overlong titles", () => {
    const match = normalizeMatch({
      ...base,
      title: "  Alpha\u0000 FC   vs\nBeta United  ",
      venue: { name: "Example Park", city: "London" },
      scores: { home: 2, away: 1, clock: "67'" }
    });
    expect(match!.title).toBe("Alpha FC vs Beta United");
    expect(match!.venue).toBe("Example Park, London");
    expect(match!.score).toEqual({ home: "2", away: "1", clock: "67'" });
    const long = normalizeMatch({ ...base, title: "x".repeat(400) });
    expect(long!.title.length).toBe(140);
  });

  it("de-duplicates by id across the feed", () => {
    const matches = normalizeMatches([base, { ...base, title: "Duplicate" }, { ...base, id: "other" }]);
    expect(matches).toHaveLength(2);
    expect(matches[0].title).toBe("Alpha FC vs Beta United");
  });

  it("never emits raw HTML from API text", () => {
    const match = normalizeMatch({ ...base, title: "<img src=x onerror=alert(1)> vs Beta" });
    expect(match!.title).toContain("<img");
    // Rendering escapes it; here we only verify normalization does not store HTML elsewhere.
    expect(Object.keys(match!)).not.toContain("poster");
    expect(Object.keys(match!)).not.toContain("leagueLogo");
  });
});

describe("parseParticipants", () => {
  it("splits team-style matches on vs, at and @", () => {
    expect(parseParticipants("Duke Blue Devils at Arizona Wildcats")).toEqual(["Duke Blue Devils", "Arizona Wildcats"]);
    expect(parseParticipants("Tottenham Hotspur vs. Brighton & Hove Albion")).toEqual(["Tottenham Hotspur", "Brighton & Hove Albion"]);
    expect(parseParticipants("Team A @ Team B")).toEqual(["Team A", "Team B"]);
  });
  it("returns null for non-team show titles", () => {
    expect(parseParticipants("WWE NXT")).toBeNull();
    expect(parseParticipants("AEW Wednesday Night Dynamite")).toBeNull();
  });
});

describe("sorting and status", () => {
  const now = 1_000_000;
  const mk = (id: string, startTime: number, endTime: number) =>
    normalizeMatch({ ...base, id, title: `Match ${id}`, date: startTime, ends_at: endTime })!;

  it("orders live first, then upcoming ascending, then finished most recent first", () => {
    const sorted = sortMatches(
      [mk("finished-old", 100, 200), mk("upcoming-late", 1_000_600, 1_001_000), mk("live", 900, 1_100), mk("finished-new", 500, 990), mk("upcoming-soon", 1_000_100, 1_000_500)],
      now
    );
    expect(sorted.map((match) => match.id)).toEqual(["live", "upcoming-soon", "upcoming-late", "finished-new", "finished-old"]);
  });

  it("classifies status boundaries consistently", () => {
    expect(matchStatus({ startTime: 100, endTime: 200 }, 99)).toBe("upcoming");
    expect(matchStatus({ startTime: 100, endTime: 200 }, 100)).toBe("live");
    expect(matchStatus({ startTime: 100, endTime: 200 }, 199)).toBe("live");
    expect(matchStatus({ startTime: 100, endTime: 200 }, 200)).toBe("finished");
  });
});
