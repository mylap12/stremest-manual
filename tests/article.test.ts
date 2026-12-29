import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import articleSource from "../src/data/home-article.json";
import { renderArticle, type ArticleDocument } from "../src/lib/article";
import { FEATURE_ICONS, featureIcon } from "../src/lib/feature-icons";
import { SITE } from "../src/lib/site";

const doc = articleSource as unknown as ArticleDocument;
const rendered = renderArticle(doc);

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gu, " ")
    .replace(/&amp;/gu, "&")
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .replace(/&quot;/gu, '"')
    .replace(/&#39;/gu, "'");
}

/**
 * Visible text of generated markup. Block boundaries become spaces (so adjacent
 * paragraphs do not run together), while inline tags such as <strong> are
 * removed without inserting whitespace, matching how a browser's textContent
 * reads the sentence. Whitespace then collapses exactly as in the baseline.
 */
function visibleText(html: string): string {
  return decodeEntities(
    html
      .replace(/<\/(?:p|h[1-6]|li|tr|td|th|div|section|article|ol|ul|table|thead|tbody|summary)>/giu, " ")
      .replace(/<(?:br|hr)\s*\/?>/giu, " ")
      .replace(/<[^>]+>/gu, "")
  )
    .replace(/\s+/gu, " ")
    .trim();
}

describe("homepage article preservation", () => {
  it("matches the extracted source article word-for-word", () => {
    const baseline = readFileSync(path.resolve(__dirname, "fixtures/article-text.txt"), "utf8").replace(/\s+/gu, " ").trim();
    expect(visibleText(rendered.html)).toBe(baseline);
  });

  it("keeps the current homepage metadata, H1 and intro with StreamEast brand casing", () => {
    // Homepage SEO title, meta description and dates are controlled by site.settings.yml.
    expect(SITE.homepage).toEqual({
      title: "StreamEast - Live Sports Streaming NBA, NFL, Boxing & More",
      metaDescription:
        "StreamEast offers free live sports streaming in HD. Watch NFL, NBA, NHL, UFC, soccer, and more. No sign-ups, no subscriptions, just live sports action.",
      publishedTime: "2026-12-29",
      modifiedTime: "2026-12-29",
      updatedTime: "2026-12-29T15:30:36+00:00"
    });
    expect(doc.meta.h1).toBe("StreamEast \u2013 Free Live Sports Streaming");
    expect(doc.meta.intro).toBe(
      "StreamEast is your destination for free live sports streaming. Watch NFL, NBA, MLB, UFC, soccer, and college sports in HD. No sign-up, no registration, no subscriptions. Just choose your game, pick a stream, and enjoy the action."
    );
    expect(doc.blocks[0]).toEqual({ type: "h2", text: "About StreamEast Original Website" });
    expect(doc.meta).not.toHaveProperty("title");
    expect(doc.meta).not.toHaveProperty("metaDescription");
  });

  it("capitalizes the first letter of every heading and sentence", () => {
    const texts: string[] = [doc.meta.h1, doc.meta.intro];
    const headings: string[] = [];
    for (const block of doc.blocks) {
      if (block.type === "h2" || block.type === "h3") {
        headings.push(block.text);
        texts.push(block.text);
      } else if (block.type === "p") {
        texts.push(block.text);
      } else if (block.type === "list") {
        for (const item of block.items) texts.push(item.text);
      } else if (block.type === "table") {
        for (const row of [block.head, ...block.rows]) {
          for (const cell of row) texts.push(cell);
        }
      }
    }

    expect(headings.filter((heading) => /^[a-z]/u.test(heading))).toEqual([]);
    const lowercaseSentenceStarts: string[] = [];
    for (const text of texts) {
      const trimmed = text.trim();
      if (/^[a-z]/u.test(trimmed)) lowercaseSentenceStarts.push(trimmed.slice(0, 60));
      for (const match of text.matchAll(/[.!?]["')\]\u201d\u2019]*\s+([a-z][^\s]*)/gu)) {
        lowercaseSentenceStarts.push(match[0].slice(0, 60));
      }
    }
    expect(lowercaseSentenceStarts).toEqual([]);

    for (const title of [
      "Is StreamEast back",
      "What happened to StreamEast?",
      "Is StreamEast safe?",
      "Does StreamEast have viruses?",
      "Does StreamEast still work?"
    ]) {
      expect(headings).toContain(title);
    }
    expect(rendered.toc.find((item) => item.id === "is-streameast-back")?.text).toBe("Is StreamEast back");
  });

  it("uses the canonical StreamEast brand casing everywhere in the article", () => {
    const variants = [...visibleText(rendered.html).matchAll(/streameast/giu)].map((match) => match[0]);
    expect(variants.length).toBeGreaterThan(20);
    expect(variants.filter((variant) => variant !== "StreamEast")).toEqual([]);
    expect(visibleText(rendered.html)).toContain("previous StreamEast.com domain was banned");
    expect(visibleText(rendered.html)).toContain("new StreamEast V2 website");
  });

  it("does not publish editorial brief lines as visible copy", () => {
    for (const note of ["Hero quick navigation buttons", "Then the main category navigation", "Then the main article start", "Meta Description:", "Title:", "H1:", "Intro meta:"]) {
      expect(visibleText(rendered.html)).not.toContain(note);
    }
  });

  it("unwraps old-domain hyperlinks but keeps their anchor words", () => {
    expect(rendered.html).not.toMatch(/<a\s/iu);
    expect(visibleText(rendered.html)).toContain("our previous StreamEast.com domain was banned");
    expect(visibleText(rendered.html)).toContain("our main StreamEast website StreamEast.com became unavailable");
  });

  it("renders semantic structure: headings, lists, table and FAQ cards", () => {
    expect(rendered.toc).toHaveLength(17);
    expect(rendered.toc[0]).toEqual({ id: "about-streameast-original-website", text: "About StreamEast Original Website" });
    expect(rendered.toc.at(-1)?.text).toBe("Frequently Asked Questions");
    expect((rendered.html.match(/<h2 /gu) || []).length).toBe(17);
    expect((rendered.html.match(/<table/gu) || []).length).toBe(1);
    expect((rendered.html.match(/<thead>/gu) || []).length).toBe(1);
    expect((rendered.html.match(/<th scope="row">/gu) || []).length).toBe(17);
    expect((rendered.html.match(/class="faq-item"/gu) || []).length).toBe(13);
    expect((rendered.html.match(/<ol class="article-list">/gu) || []).length).toBe(1);
    expect((rendered.html.match(/<ul class="article-list">/gu) || []).length).toBe(6);
  });

  it("renders the StreamEast V2 Features list as semantic icon cards", () => {
    const section = rendered.html.match(/<section class="article-features"[\s\S]*?<\/section>/u)?.[0] || "";
    expect(section).not.toBe("");
    expect(section).toContain('aria-labelledby="streameast-v2-features"');
    expect((section.match(/<h2 id="streameast-v2-features" class="article-h2">StreamEast V2 Features<\/h2>/gu) || []).length).toBe(1);
    expect(section).toContain('<ol class="feature-grid" role="list">');
    expect((section.match(/<li class="feature-card">/gu) || []).length).toBe(11);
    expect((section.match(/<h3 class="feature-card__title">/gu) || []).length).toBe(11);
    expect((section.match(/<span class="feature-card__icon" aria-hidden="true"><svg /gu) || []).length).toBe(11);
    expect((section.match(/<p class="feature-card__text">/gu) || []).length).toBe(11);
    expect((section.match(/<svg [^>]*aria-hidden="true"[^>]*focusable="false"/gu) || []).length).toBe(11);

    const titles = [...section.matchAll(/<h3 class="feature-card__title">([^<]+)<\/h3>/gu)].map((match) =>
      decodeEntities(match[1])
    );
    expect(titles).toHaveLength(11);
    expect(titles.every((title) => title.endsWith(":"))).toBe(true);
    expect(titles[0]).toBe("Category based sports schedule:");
    expect(titles[1]).toBe("Live and Upcoming Category selection:");
    expect(titles[3]).toBe("Search Feature:");
    expect(titles[5]).toBe("Top Leagues & Sports:");
    expect(titles[7]).toBe("High Definition (HD) Stream Links:");
    expect(titles[10]).toBe("Any device supported:");

    const featureToc = rendered.toc.find((item) => item.text === "StreamEast V2 Features");
    expect(featureToc?.id).toBe("streameast-v2-features");
    expect(rendered.toc).toHaveLength(17);
  });

  it("provides a distinct inline SVG icon for every feature heading", () => {
    expect(Object.keys(FEATURE_ICONS)).toHaveLength(11);
    expect(new Set(Object.values(FEATURE_ICONS)).size).toBe(11);
    for (const svg of Object.values(FEATURE_ICONS)) {
      expect(svg.startsWith('<svg viewBox="0 0 24 24"')).toBe(true);
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).toContain('focusable="false"');
      expect(svg).not.toContain("<script");
      expect(svg).not.toContain("<text");
    }
    expect(featureIcon("Search Feature:")).toBe(FEATURE_ICONS["search feature"]);
    expect(featureIcon("Top Leagues & Sports:")).toBe(FEATURE_ICONS["top leagues & sports"]);
    expect(featureIcon("Unknown feature:")).toContain("<svg");
  });

  it("keeps every heading id unique", () => {
    const ids = [...rendered.html.matchAll(/\sid="([^"]+)"/gu)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^[a-z0-9-]+$/u.test(id))).toBe(true);
  });
});
