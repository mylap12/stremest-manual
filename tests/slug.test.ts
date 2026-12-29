import { describe, expect, it } from "vitest";
import { etDateKey, isCleanPath, matchPath, matchSlug, shortHash, slugify } from "../src/lib/slug";

describe("slugify", () => {
  it("creates clean ASCII slugs from team and event names", () => {
    expect(slugify("Brighton & Hove Albion")).toBe("brighton-and-hove-albion");
    expect(slugify("Atlético Madrid")).toBe("atletico-madrid");
    expect(slugify("Paris Saint-Germain")).toBe("paris-saint-germain");
    expect(slugify("O'Reilly's XI")).toBe("oreillys-xi");
    expect(slugify("TSV 1860 München")).toBe("tsv-1860-munchen");
    expect(slugify("  ***  ")).toBe("");
  });

  it("transliterates special letters rather than dropping them", () => {
    expect(slugify("Straße")).toBe("strasse");
    expect(slugify("Ægir Øresund")).toBe("aegir-oresund");
    expect(slugify("Łódź")).toBe("lodz");
  });

  it("never emits characters outside [a-z0-9-]", () => {
    const nasty = "2026/27 World Championships — Day 15: Evening Session (€, 日本語, emoji 🏆, a_b, 100%)";
    const result = slugify(nasty);
    expect(result).toMatch(/^[a-z0-9-]+$/u);
    expect(result).not.toMatch(/--/u);
    expect(result.startsWith("-")).toBe(false);
    expect(result.endsWith("-")).toBe(false);
  });

  it("caps length deterministically and hashes long ids", () => {
    const longId = "a".repeat(150);
    const slug = matchSlug(longId);
    expect(slug.length).toBeLessThanOrEqual(96);
    expect(slug.endsWith(shortHash(longId))).toBe(true);
    expect(matchSlug(longId)).toBe(slug);
    expect(matchSlug("", "Some title")).toBe("some-title");
  });

  it("produces sitemap-safe paths", () => {
    const path = matchPath({
      id: "2026-27-world-championships-day-15-evening-session",
      title: "2026/27 World Championships | Day 15 - Evening Session",
      startTime: Date.UTC(2026, 11, 29, 1, 0, 0)
    });
    expect(path).toMatch(/^\/matches\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+\/$/u);
    expect(isCleanPath(path)).toBe(true);
    expect(decodeURIComponent(path)).toBe(path);
  });

  it("uses the US Eastern calendar date for the URL", () => {
    // 2026-12-29 01:00 UTC is still the evening of 2026-12-28 in New York.
    const timestamp = Date.UTC(2026, 11, 29, 1, 0, 0);
    expect(etDateKey(timestamp)).toBe("2026-12-28");
    expect(matchPath({ id: "test-match", title: "Test", startTime: timestamp })).toBe("/matches/2026-12-28-test-match/");
  });
});
