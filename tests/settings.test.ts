import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS_PATH,
  generatedPublicFiles,
  generatedSourceFiles,
  isEffectiveSnippet,
  loadSettings,
  normalizeDomain,
  normalizeEmail,
  normalizeSettings,
  stripHtmlComments
} from "../scripts/lib/settings.mjs";
import { SITE, SITE_FLAGS } from "../src/lib/site";

const baseHomepage = () => ({
  title: "StreamEast - Live Sports Streaming NBA, NFL, Boxing & More",
  meta_description:
    "StreamEast offers free live sports streaming in HD. Watch NFL, NBA, NHL, UFC, soccer, and more. No sign-ups, no subscriptions, just live sports action.",
  published_time: "2026-12-29",
  modified_time: "2026-12-29",
  updated_time: "2026-12-29T15:30:36+00:00"
});

const baseSettings = () => ({
  domain: "example.com",
  contact_email: "admin@example.com",
  homepage: baseHomepage()
});

const tempDirs: string[] = [];
function writeTempSettings(name: string, content: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), "streameast-settings-"));
  tempDirs.push(dir);
  const file = path.join(dir, name);
  writeFileSync(file, content, "utf8");
  return file;
}

afterEach(() => {
  delete process.env.STREAMEAST_SETTINGS_FILE;
  while (tempDirs.length) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("settings: domain and email validation", () => {
  it("normalizes bare hostnames and pasted URLs to a lowercase host", () => {
    expect(normalizeDomain("Example.COM")).toBe("example.com");
    expect(normalizeDomain("  www.example.com/  ")).toBe("www.example.com");
    expect(normalizeDomain("https://Example.com/")).toBe("example.com");
    expect(normalizeDomain("http://www.example.com")).toBe("www.example.com");
    expect(normalizeDomain("example.com.")).toBe("example.com");
    expect(normalizeDomain("sub-domain.example.co.uk")).toBe("sub-domain.example.co.uk");
  });

  it("rejects missing, malformed or non-hostname domains", () => {
    for (const bad of [
      "",
      "   ",
      "localhost",
      "example",
      "example.c",
      "-example.com",
      "example-.com",
      "exa mple.com",
      "example.com/path",
      "example.com:8080",
      "https://example.com/path",
      "https://user:pass@example.com",
      "https://example.com/?q=1",
      "https://example.com:443",
      "ftp://example.com",
      "javascript:alert(1)",
      42
    ]) {
      expect(() => normalizeDomain(bad as string), String(bad)).toThrow();
    }
  });

  it("accepts normal contact emails and rejects malformed ones", () => {
    expect(normalizeEmail(" editor@streameast.example ")).toBe("editor@streameast.example");
    for (const bad of ["", "admin", "admin@", "@example.com", "admin@example", "a b@example.com"]) {
      expect(() => normalizeEmail(bad), bad).toThrow(/contact_email/u);
    }
  });
});

describe("settings: defaults and script validation", () => {
  it("builds safe defaults with every script disabled", () => {
    const settings = normalizeSettings(baseSettings());
    expect(settings.domain).toBe("example.com");
    expect(settings.host).toBe("example.com");
    expect(settings.origin).toBe("https://example.com");
    expect(settings.url).toBe("https://example.com/");
    expect(settings.email).toBe("admin@example.com");
    expect(settings.homepage).toEqual({
      title: "StreamEast - Live Sports Streaming NBA, NFL, Boxing & More",
      metaDescription:
        "StreamEast offers free live sports streaming in HD. Watch NFL, NBA, NHL, UFC, soccer, and more. No sign-ups, no subscriptions, just live sports action.",
      publishedTime: "2026-12-29",
      modifiedTime: "2026-12-29",
      updatedTime: "2026-12-29T15:30:36+00:00"
    });
    expect(settings.popunder).toEqual({ enabled: false, placement: "body_end", code: "" });
    expect(settings.histats).toEqual({ enabled: false, placement: "body_end", code: "" });
    expect(settings.customScripts).toEqual({ head: "", body_start: "", body_end: "" });
    expect(settings.scriptEntries).toEqual([]);
    expect(settings.scripts).toEqual({ head: [], body_start: [], body_end: [] });
    expect(settings.flags).toEqual({
      popunder: false,
      histats: false,
      customScripts: false,
      hasThirdPartyScripts: false
    });
  });

  it("rejects a missing or non-mapping settings file and invalid section types", () => {
    expect(() => normalizeSettings(null)).toThrow(/YAML mapping/u);
    expect(() => normalizeSettings([])).toThrow(/YAML mapping/u);
    expect(() => normalizeSettings({ ...baseSettings(), popunder: "code" })).toThrow(/popunder must be a mapping/u);
    expect(() => normalizeSettings({ ...baseSettings(), custom_scripts: [] })).toThrow(/custom_scripts must be a mapping/u);
    expect(() => normalizeSettings({ ...baseSettings(), homepage: [] })).toThrow(/homepage must be a mapping/u);
  });

  it("validates enabled booleans, placements and code types", () => {
    expect(() => normalizeSettings({ ...baseSettings(), popunder: { enabled: "yes", code: "<script>x</script>" } })).toThrow(
      /popunder\.enabled must be true or false/u
    );
    expect(() => normalizeSettings({ ...baseSettings(), histats: { enabled: 1, code: "<script>x</script>" } })).toThrow(
      /histats\.enabled must be true or false/u
    );
    for (const placement of ["top", "footer", "", 1]) {
      expect(
        () => normalizeSettings({ ...baseSettings(), histats: { enabled: false, placement, code: "" } }),
        String(placement)
      ).toThrow(/histats\.placement must be one of/u);
    }
    expect(() => normalizeSettings({ ...baseSettings(), popunder: { enabled: true, code: 123 } })).toThrow(
      /popunder\.code must be text/u
    );
    expect(() => normalizeSettings({ ...baseSettings(), custom_scripts: { head: ["<script>"] } })).toThrow(
      /custom_scripts\.head must be text/u
    );
  });

  it("rejects enabled snippets that are empty or only placeholder comments", () => {
    expect(() => normalizeSettings({ ...baseSettings(), popunder: { enabled: true, code: "" } })).toThrow(
      /popunder\.enabled is true but popunder\.code is empty/u
    );
    expect(() =>
      normalizeSettings({
        ...baseSettings(),
        histats: { enabled: true, code: "  <!-- Paste your full Histats tracking code here -->\n" }
      })
    ).toThrow(/histats\.enabled is true but histats\.code is empty or only contains placeholder comments/u);

    expect(stripHtmlComments("<!-- a --><script>1</script><!-- b -->")).toContain("<script>1</script>");
    expect(isEffectiveSnippet("<!-- only a comment -->")).toBe(false);
    expect(isEffectiveSnippet("<!-- c --> <script>window.x=1</script>")).toBe(true);
  });

  it("keeps disabled pop-under/Histats code out of the output while allowing it to be pre-filled", () => {
    const settings = normalizeSettings({
      ...baseSettings(),
      popunder: { enabled: false, placement: "head", code: "<script>window.pop = 1;</script>" },
      histats: { enabled: false, placement: "body_start", code: "<script>window.histats = 1;</script>" }
    });
    expect(settings.scriptEntries).toEqual([]);
    expect(settings.scripts).toEqual({ head: [], body_start: [], body_end: [] });
    expect(settings.flags).toEqual({
      popunder: false,
      histats: false,
      customScripts: false,
      hasThirdPartyScripts: false
    });
  });
});

describe("settings: script grouping, order and flags", () => {
  const popCode = '<script async src="https://ads.example/pop.js"></script>';
  const histatsCode = '<script>var _histats = 1;</script><noscript><img src="https://histats.example/p.gif" alt=""></noscript>';
  const headCode = '<meta name="verify" content="abc">';
  const bodyStartCode = "<script>window.consentLoaded = true;</script>";
  const bodyEndCode = '<script src="https://cdn.example/widget.js"></script>';

  it("groups enabled snippets by placement in popunder, Histats, custom order", () => {
    const settings = normalizeSettings({
      ...baseSettings(),
      domain: "www.streameast.example",
      popunder: { enabled: true, placement: "body_end", code: popCode },
      histats: { enabled: true, placement: "head", code: histatsCode },
      custom_scripts: { head: headCode, body_start: bodyStartCode, body_end: bodyEndCode }
    });
    expect(settings.origin).toBe("https://www.streameast.example");
    expect(settings.scripts).toEqual({
      head: [histatsCode, headCode],
      body_start: [bodyStartCode],
      body_end: [popCode, bodyEndCode]
    });
    expect(settings.scriptEntries.map((entry: { name: string; placement: string }) => `${entry.name}@${entry.placement}`)).toEqual([
      "popunder@body_end",
      "histats@head",
      "custom_head@head",
      "custom_body_start@body_start",
      "custom_body_end@body_end"
    ]);
    expect(settings.flags).toEqual({
      popunder: true,
      histats: true,
      customScripts: true,
      hasThirdPartyScripts: true
    });
  });

  it("ignores empty and comment-only custom snippets and defaults placements to body_end", () => {
    const settings = normalizeSettings({
      ...baseSettings(),
      histats: { enabled: true, code: histatsCode },
      custom_scripts: {
        head: "<!-- cookie consent goes here -->",
        body_start: "   ",
        body_end: bodyEndCode
      }
    });
    expect(settings.histats.placement).toBe("body_end");
    expect(settings.scripts).toEqual({ head: [], body_start: [], body_end: [histatsCode, bodyEndCode] });
    expect(settings.flags).toEqual({
      popunder: false,
      histats: true,
      customScripts: true,
      hasThirdPartyScripts: true
    });
  });

  it("reports customScripts/hasThirdPartyScripts accurately when only custom snippets exist", () => {
    const customOnly = normalizeSettings({
      ...baseSettings(),
      custom_scripts: { head: headCode, body_start: "", body_end: "" }
    });
    expect(customOnly.flags).toEqual({
      popunder: false,
      histats: false,
      customScripts: true,
      hasThirdPartyScripts: true
    });

    const none = normalizeSettings({
      ...baseSettings(),
      custom_scripts: { head: "<!-- placeholder -->", body_start: " ", body_end: "" }
    });
    expect(none.flags).toEqual({
      popunder: false,
      histats: false,
      customScripts: false,
      hasThirdPartyScripts: false
    });
  });
});

describe("settings: homepage metadata and dates", () => {
  it("normalizes homepage text to single lines and accepts valid dates/timestamps", () => {
    const settings = normalizeSettings({
      ...baseSettings(),
      homepage: {
        ...baseHomepage(),
        title: "  StreamEast   Live Sports  ",
        meta_description: " Watch live sports\n in HD. ",
        updated_time: "2026-12-29T15:30:36Z"
      }
    });
    expect(settings.homepage).toEqual({
      title: "StreamEast Live Sports",
      metaDescription: "Watch live sports in HD.",
      publishedTime: "2026-12-29",
      modifiedTime: "2026-12-29",
      updatedTime: "2026-12-29T15:30:36Z"
    });
    for (const updatedTime of [
      "2026-12-29T15:30:36+00:00",
      "2026-12-29T15:30:36.123+05:30",
      "2026-12-29T15:30:36Z"
    ]) {
      const result = normalizeSettings({
        ...baseSettings(),
        homepage: { ...baseHomepage(), updated_time: updatedTime }
      });
      expect(result.homepage.updatedTime).toBe(updatedTime);
    }
  });

  it("requires homepage title and meta description", () => {
    const withoutHomepage: Record<string, unknown> = { ...baseSettings() };
    delete withoutHomepage.homepage;
    expect(() => normalizeSettings(withoutHomepage)).toThrow(/homepage\.title is required/u);
    expect(() => normalizeSettings({ ...baseSettings(), homepage: { ...baseHomepage(), title: "" } })).toThrow(
      /homepage\.title cannot be empty/u
    );
    expect(() => normalizeSettings({ ...baseSettings(), homepage: { ...baseHomepage(), title: "   " } })).toThrow(
      /homepage\.title cannot be empty/u
    );
    expect(() => normalizeSettings({ ...baseSettings(), homepage: { ...baseHomepage(), title: 42 } })).toThrow(
      /homepage\.title is required/u
    );
    expect(
      () => normalizeSettings({ ...baseSettings(), homepage: { ...baseHomepage(), meta_description: "" } })
    ).toThrow(/homepage\.meta_description cannot be empty/u);
    expect(
      () => normalizeSettings({ ...baseSettings(), homepage: { ...baseHomepage(), meta_description: null } })
    ).toThrow(/homepage\.meta_description is required/u);
  });

  it("rejects invalid article dates and update timestamps", () => {
    for (const bad of ["", "2026-2-3", "2026-02-31", "29-12-2026", "2026-12-29T00:00:00Z", "not-a-date", 20261229]) {
      expect(
        () => normalizeSettings({ ...baseSettings(), homepage: { ...baseHomepage(), published_time: bad } }),
        `published ${String(bad)}`
      ).toThrow(/homepage\.published_time must be a valid date in YYYY-MM-DD/u);
      expect(
        () => normalizeSettings({ ...baseSettings(), homepage: { ...baseHomepage(), modified_time: bad } }),
        `modified ${String(bad)}`
      ).toThrow(/homepage\.modified_time must be a valid date in YYYY-MM-DD/u);
    }
    for (const bad of [
      "",
      "2026-12-29",
      "2026-12-29T15:30:36",
      "2026-13-01T00:00:00+00:00",
      "2026-02-31T00:00:00Z",
      "not-a-date"
    ]) {
      expect(
        () => normalizeSettings({ ...baseSettings(), homepage: { ...baseHomepage(), updated_time: bad } }),
        `updated ${String(bad)}`
      ).toThrow(/homepage\.updated_time must be an ISO 8601 date-time with timezone/u);
    }
  });
});

describe("settings: generated files and loader", () => {
  it("generates CNAME, robots.txt, public-safe site.json and server-only scripts.json", () => {
    const settings = normalizeSettings({
      ...baseSettings(),
      domain: "sports.example.org",
      contact_email: "hello@sports.example.org",
      homepage: {
        title: "Sports Example Home",
        meta_description: "Watch live sports on Sports Example.",
        published_time: "2026-01-02",
        modified_time: "2026-03-04",
        updated_time: "2026-03-04T05:06:07+00:00"
      },
      popunder: { enabled: true, placement: "body_end", code: '<script src="https://ads.example/p.js"></script>' },
      histats: { enabled: true, placement: "body_end", code: "<script>_histats.track();</script>" },
      custom_scripts: { head: '<meta name="x" content="y">', body_start: "", body_end: "<script>custom();</script>" }
    });

    const publicFiles = generatedPublicFiles(settings);
    expect(publicFiles["public/CNAME"]).toBe("sports.example.org\n");
    expect(publicFiles["public/robots.txt"]).toBe(
      "User-agent: *\nAllow: /\nDisallow: /search/\nDisallow: /data/\n\nSitemap: https://sports.example.org/sitemap.xml\n"
    );

    const sourceFiles = generatedSourceFiles(settings);
    const site = JSON.parse(sourceFiles["src/generated/site.json"]);
    const scripts = JSON.parse(sourceFiles["src/generated/scripts.json"]);
    expect(site).toEqual({
      generatedFrom: "site.settings.yml",
      domain: "sports.example.org",
      host: "sports.example.org",
      origin: "https://sports.example.org",
      url: "https://sports.example.org/",
      email: "hello@sports.example.org",
      homepage: {
        title: "Sports Example Home",
        metaDescription: "Watch live sports on Sports Example.",
        publishedTime: "2026-01-02",
        modifiedTime: "2026-03-04",
        updatedTime: "2026-03-04T05:06:07+00:00"
      },
      flags: { popunder: true, histats: true, customScripts: true, hasThirdPartyScripts: true }
    });
    expect(scripts).toEqual({
      generatedFrom: "site.settings.yml",
      head: ['<meta name="x" content="y">'],
      body_start: [],
      body_end: ["<script>_histats.track();</script>", "<script>custom();</script>"],
      popunder: {
        placement: "body_end",
        code: '<script src="https://ads.example/p.js"></script>'
      }
    });
    expect(scripts.body_end).not.toContain('<script src="https://ads.example/p.js"></script>');
    // The public settings module must never contain raw third-party snippets.
    expect(sourceFiles["src/generated/site.json"]).not.toContain("ads.example");
    expect(sourceFiles["src/generated/site.json"]).not.toContain("_histats");
  });

  it("keeps pop-under separate from sitewide scripts and emits null when disabled", () => {
    const enabled = normalizeSettings({
      ...baseSettings(),
      popunder: { enabled: true, placement: "head", code: "<script>popUnder();</script>" },
      histats: { enabled: true, placement: "head", code: "<script>histats();</script>" },
      custom_scripts: { head: '<meta name="verify" content="1">', body_start: "", body_end: "" }
    });
    const enabledScripts = JSON.parse(generatedSourceFiles(enabled)["src/generated/scripts.json"]);
    expect(enabledScripts.popunder).toEqual({ placement: "head", code: "<script>popUnder();</script>" });
    expect(enabledScripts.head).toEqual(["<script>histats();</script>", '<meta name="verify" content="1">']);
    expect(enabledScripts.body_start).toEqual([]);
    expect(enabledScripts.body_end).toEqual([]);

    const disabled = normalizeSettings({
      ...baseSettings(),
      popunder: { enabled: false, placement: "body_end", code: "<script>popUnder();</script>" }
    });
    const disabledScripts = JSON.parse(generatedSourceFiles(disabled)["src/generated/scripts.json"]);
    expect(disabledScripts.popunder).toBeNull();
    expect(disabledScripts).toEqual({
      generatedFrom: "site.settings.yml",
      head: [],
      body_start: [],
      body_end: [],
      popunder: null
    });
  });

  it("loads the active YAML file, honors STREAMEAST_SETTINGS_FILE and reports readable errors", () => {
    const yaml = [
      "domain: Alt.Example.COM",
      "contact_email: team@alt.example.com",
      "homepage:",
      "  title: 'Alt Home Title'",
      "  meta_description: 'Alt home meta description for testing.'",
      "  published_time: '2026-02-01'",
      "  modified_time: '2026-02-03'",
      "  updated_time: '2026-02-03T04:05:06+00:00'",
      "popunder:",
      "  enabled: true",
      "  placement: body_start",
      "  code: |",
      "    <script>window.alt = 1;</script>",
      "histats:",
      "  enabled: false",
      "  placement: body_end",
      "  code: |",
      "    <script>window.disabledHistats = 1;</script>",
      "custom_scripts:",
      "  head: '<meta name=\"alt\" content=\"1\">'",
      "  body_start: \"\"",
      "  body_end: \"\"",
      ""
    ].join("\n");
    const file = writeTempSettings("alt.settings.yml", yaml);
    process.env.STREAMEAST_SETTINGS_FILE = file;

    const settings = loadSettings();
    expect(settings.source).toBe("alt.settings.yml");
    expect(settings.domain).toBe("alt.example.com");
    expect(settings.origin).toBe("https://alt.example.com");
    expect(settings.email).toBe("team@alt.example.com");
    expect(settings.homepage).toEqual({
      title: "Alt Home Title",
      metaDescription: "Alt home meta description for testing.",
      publishedTime: "2026-02-01",
      modifiedTime: "2026-02-03",
      updatedTime: "2026-02-03T04:05:06+00:00"
    });
    expect(settings.popunder).toEqual({
      enabled: true,
      placement: "body_start",
      code: "<script>window.alt = 1;</script>"
    });
    expect(settings.histats.enabled).toBe(false);
    expect(settings.scripts.body_start).toEqual(["<script>window.alt = 1;</script>"]);
    expect(settings.scripts.head).toEqual(['<meta name="alt" content="1">']);
    expect(settings.scripts.body_end).toEqual([]);

    const broken = writeTempSettings("broken.settings.yml", "domain: [unterminated\n");
    process.env.STREAMEAST_SETTINGS_FILE = broken;
    expect(() => loadSettings()).toThrow(/Invalid YAML in broken\.settings\.yml/u);

    const invalid = writeTempSettings("invalid.settings.yml", "domain: not a domain\ncontact_email: admin@example.com\n");
    process.env.STREAMEAST_SETTINGS_FILE = invalid;
    expect(() => loadSettings()).toThrow(/invalid\.settings\.yml: domain must be/u);

    const missingHomepage = writeTempSettings(
      "no-homepage.settings.yml",
      "domain: example.com\ncontact_email: admin@example.com\n"
    );
    process.env.STREAMEAST_SETTINGS_FILE = missingHomepage;
    expect(() => loadSettings()).toThrow(/no-homepage\.settings\.yml: homepage\.title is required/u);

    process.env.STREAMEAST_SETTINGS_FILE = path.join(tmpdir(), "streameast-missing-settings.yml");
    expect(() => loadSettings()).toThrow(/Cannot read settings file/u);
  });

  it("keeps the built SITE config, generated files and committed defaults in sync", () => {
    const active = loadSettings(DEFAULT_SETTINGS_PATH);
    expect(SITE.url).toBe(active.origin);
    expect(SITE.host).toBe(active.host);
    expect(SITE.email).toBe(active.email);
    expect(SITE.homepage).toEqual(active.homepage);
    expect(SITE_FLAGS).toEqual(active.flags);

    const root = path.resolve(__dirname, "..");
    const publicFiles = generatedPublicFiles(active);
    expect(readFileSync(path.join(root, "public/CNAME"), "utf8")).toBe(publicFiles["public/CNAME"]);
    expect(readFileSync(path.join(root, "public/robots.txt"), "utf8").replace(/\r\n/gu, "\n")).toBe(
      publicFiles["public/robots.txt"]
    );
    const sourceFiles = generatedSourceFiles(active);
    expect(readFileSync(path.join(root, "src/generated/site.json"), "utf8").replace(/\r\n/gu, "\n")).toBe(
      sourceFiles["src/generated/site.json"]
    );
    expect(readFileSync(path.join(root, "src/generated/scripts.json"), "utf8").replace(/\r\n/gu, "\n")).toBe(
      sourceFiles["src/generated/scripts.json"]
    );
  });
});
