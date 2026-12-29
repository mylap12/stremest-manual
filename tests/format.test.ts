import { describe, expect, it } from "vitest";
import { countdown, dayLabelET, escapeAttr, escapeHtml, initials, safeHttpsUrl, timeWithZoneET } from "../src/lib/format";
import { breadcrumbNode, graph, organizationNode, personNode, sportsEventNode, webPageNode, websiteNode } from "../src/lib/schema";
import { normalizeMatch } from "../src/lib/normalize";
import { canonicalUrl, SITE } from "../src/lib/site";

describe("format helpers", () => {
  it("formats times in US Eastern Time with the ET label", () => {
    const winter = Date.UTC(2026, 0, 15, 0, 30, 0); // 7:30 PM EST on Jan 14
    expect(timeWithZoneET(winter)).toBe("7:30 PM ET");
    expect(dayLabelET(winter, Date.UTC(2026, 0, 15, 12, 0, 0))).toBe("Yesterday");
    const summer = Date.UTC(2026, 6, 15, 23, 0, 0); // 7:00 PM EDT
    expect(timeWithZoneET(summer)).toBe("7:00 PM ET");
  });

  it("builds readable countdowns", () => {
    expect(countdown(0, 0).text).toBe("00s");
    expect(countdown(65_000, 0).text).toBe("1m 05s");
    expect(countdown(3_665_000, 0).text).toBe("1h 1m 05s");
    expect(countdown(90_065_000, 0).text).toBe("1d 1h 1m 05s");
    expect(countdown(10, 20).totalMs).toBe(0);
  });

  it("escapes user-visible data and rejects unsafe URL schemes", () => {
    expect(escapeHtml('<img src="x" onerror=\'alert(1)\'>&')).toBe("&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt;&amp;");
    expect(escapeAttr("a`b")).toContain("&#96;");
    expect(safeHttpsUrl("javascript:alert(1)")).toBe("");
    expect(safeHttpsUrl("data:text/html,boom")).toBe("");
    expect(safeHttpsUrl("https://example.org/embed?a=1&b=2")).toBe("https://example.org/embed?a=1&b=2");
  });

  it("makes initials for monogram fallbacks", () => {
    expect(initials("New Orleans Pelicans")).toBe("NP");
    expect(initials("Arsenal")).toBe("AR");
    expect(initials("")).toBe("VS");
  });
});

describe("site & schema", () => {
  const origin = SITE.url;

  it("uses the configured canonical origin with trailing slashes", () => {
    expect(origin).toMatch(/^https:\/\/[a-z0-9.-]+$/u);
    expect(canonicalUrl("/league/nba/")).toBe(`${origin}/league/nba/`);
    expect(canonicalUrl("/league/nba")).toBe(`${origin}/league/nba/`);
    expect(canonicalUrl("/sitemap.xml")).toBe(`${origin}/sitemap.xml`);
    expect(canonicalUrl("/")).toBe(`${origin}/`);
  });

  it("builds consistent Organization, WebSite and Person nodes without sensitive data", () => {
    const org = organizationNode({ includeFounder: true });
    const site = websiteNode();
    const person = personNode();
    expect(org["@id"]).toBe(`${origin}/#organization`);
    expect(org.url).toBe(`${origin}/`);
    expect((org.logo as Record<string, unknown>).url).toBe(`${origin}/images/streameast-logo.png`);
    expect((org.logo as Record<string, unknown>).url).not.toContain("/dq-admin");
    expect(org.sameAs).toEqual(["https://t.me/Sports_Streams247", "https://discord.gg/qMa9vEshk"]);
    expect(site["@id"]).toBe(`${origin}/#website`);
    expect((site.potentialAction as Record<string, unknown>).target).toBeTruthy();
    expect(person.name).toBe("Camron Pfannerstill");
    expect(person.jobTitle).toBe("Founder & Editor");
    const json = JSON.stringify({ org, person });
    // Never expose government identifiers, dates of birth, precise coordinates or street addresses in schema.
    expect(json).not.toMatch(/social security|\bssn\b|birthDate|latitude|longitude|postalCode|streetAddress/iu);
    expect((person.address as Record<string, unknown>).addressCountry).toBe("US");
  });

  it("makes breadcrumb positions start at 1 and links absolute URLs", () => {
    const bc = breadcrumbNode(
      [
        { name: "Home", href: "/" },
        { name: "Leagues", href: "/league/" },
        { name: "NBA", href: "/league/nba/" }
      ],
      `${origin}/league/nba/`
    );
    const items = bc.itemListElement as Array<Record<string, unknown>>;
    expect(items.map((item) => item.position)).toEqual([1, 2, 3]);
    expect(items[2].item).toBe(`${origin}/league/nba/`);
    const g = graph([bc, webPageNode({ canonical: `${origin}/league/nba/`, name: "NBA", description: "NBA page", breadcrumb: bc })]);
    expect(g["@context"]).toBe("https://schema.org");
    expect(g["@graph"]).toHaveLength(2);
  });

  it("creates a SportsEvent for a match page", () => {
    const match = normalizeMatch({
      id: "alpha-vs-beta",
      title: "Alpha vs Beta",
      category: "basketball",
      league_id: "nba",
      league_name: "NBA",
      date: Date.UTC(2026, 11, 29, 0, 0, 0),
      sources: []
    })!;
    const event = sportsEventNode(match, `${origin}/matches/2026-12-28-alpha-vs-beta/`);
    expect(event["@type"]).toBe("SportsEvent");
    expect(event.startDate).toBe("2026-12-29T00:00:00.000Z");
    expect((event.competitor as Array<Record<string, unknown>>).map((team) => team.name)).toEqual(["Alpha", "Beta"]);
    expect(event).not.toHaveProperty("offers");
  });
});
