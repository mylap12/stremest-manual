/**
 * Render the supplied homepage article without changing its words.
 * Only structural markup is added (headings, lists, a table, FAQ wrappers).
 */
import { featureIcon } from "./feature-icons";
import { escapeHtml } from "./format";
import { slugify } from "./slug";

export interface ArticleParagraph {
  type: "p";
  html: string;
  text: string;
}

export interface ArticleHeading {
  type: "h2" | "h3";
  text: string;
}

export interface ArticleList {
  type: "list";
  ordered: boolean;
  items: { html: string; text: string }[];
}

export interface ArticleTable {
  type: "table";
  head: string[];
  rows: string[][];
}

export type ArticleBlock = ArticleParagraph | ArticleHeading | ArticleList | ArticleTable;

export interface ArticleDocument {
  source: string;
  meta: {
    h1: string;
    intro: string;
  };
  blocks: ArticleBlock[];
}

export interface TocItem {
  id: string;
  text: string;
}

export interface RenderedArticle {
  html: string;
  toc: TocItem[];
}

function idFactory() {
  const used = new Map<string, number>();
  return (text: string): string => {
    const base = slugify(text, 80) || "section";
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen + 1}`;
  };
}

function renderList(block: ArticleList): string {
  const tag = block.ordered ? "ol" : "ul";
  const items = block.items.map((item) => `<li>${item.html.trim()}</li>`).join("");
  return `<${tag} class="article-list">${items}</${tag}>`;
}

function renderTable(block: ArticleTable): string {
  const head = block.head.map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`).join("");
  const rows = block.rows
    .map(
      (row) =>
        `<tr>${row.map((cell, index) => `<${index === 0 ? 'th scope="row"' : "td"}>${escapeHtml(cell)}</${index === 0 ? "th" : "td"}>`).join("")}</tr>`
    )
    .join("");
  return `<div class="article-table-wrap" role="region" aria-label="Popular StreamEast searches" tabindex="0"><table class="article-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

/**
 * Render the "StreamEast V2 Features" list as an icon-card grid.
 * The lead-in before each colon becomes an H3; every supplied word, including
 * the colon, stays in the same order so the article baseline still matches.
 */
function renderFeaturesSection(
  id: string,
  heading: string,
  leads: ArticleParagraph[],
  list: ArticleList
): string {
  const cards = list.items
    .map((item) => {
      const text = item.text.trim();
      const colon = text.indexOf(":");
      const title = colon > 0 ? text.slice(0, colon + 1).trim() : text;
      const body = colon > 0 ? text.slice(colon + 1).trim() : "";
      return `<li class="feature-card"><span class="feature-card__icon" aria-hidden="true">${featureIcon(title)}</span><div class="feature-card__body"><h3 class="feature-card__title">${escapeHtml(title)}</h3>${
        body ? `<p class="feature-card__text">${escapeHtml(body)}</p>` : ""
      }</div></li>`;
    })
    .join("");
  const leadHtml = leads
    .map((paragraph) => `<p class="article-features__lead">${paragraph.html.trim()}</p>`)
    .join("");
  return `<section class="article-features" aria-labelledby="${id}"><h2 id="${id}" class="article-h2">${escapeHtml(heading)}</h2>${leadHtml}<ol class="feature-grid" role="list">${cards}</ol></section>`;
}

export function renderArticle(doc: ArticleDocument): RenderedArticle {
  const nextId = idFactory();
  const toc: TocItem[] = [];
  const out: string[] = [];
  const blocks = doc.blocks;

  const faqStart = blocks.findIndex(
    (block) => block.type === "h2" && /^frequently asked questions$/iu.test(block.text.trim())
  );

  const mainBlocks = faqStart === -1 ? blocks : blocks.slice(0, faqStart);
  for (let index = 0; index < mainBlocks.length; index += 1) {
    const block = mainBlocks[index];

    // Special layout for "StreamEast V2 Features": H2 + intro paragraph(s) + the
    // ordered feature list become one semantic section with icon cards.
    if (block.type === "h2" && /^streameast v2 features$/iu.test(block.text.trim())) {
      let cursor = index + 1;
      const leads: ArticleParagraph[] = [];
      while (cursor < mainBlocks.length && mainBlocks[cursor].type === "p") {
        leads.push(mainBlocks[cursor] as ArticleParagraph);
        cursor += 1;
      }
      const featureList = mainBlocks[cursor];
      if (featureList && featureList.type === "list" && featureList.ordered) {
        const id = nextId(block.text);
        toc.push({ id, text: block.text });
        out.push(renderFeaturesSection(id, block.text, leads, featureList));
        index = cursor;
        continue;
      }
      // Unexpected shape: fall through to the ordinary heading/paragraph path.
    }

    if (block.type === "h2") {
      const id = nextId(block.text);
      toc.push({ id, text: block.text });
      out.push(`<h2 id="${id}" class="article-h2">${escapeHtml(block.text)}</h2>`);
    } else if (block.type === "h3") {
      const id = nextId(block.text);
      out.push(`<h3 id="${id}" class="article-h3">${escapeHtml(block.text)}</h3>`);
    } else if (block.type === "p") {
      out.push(`<p>${block.html.trim()}</p>`);
    } else if (block.type === "list") {
      out.push(renderList(block));
    } else if (block.type === "table") {
      out.push(renderTable(block));
    }
  }

  if (faqStart !== -1) {
    const faqBlock = blocks[faqStart];
    if (faqBlock.type === "h2") {
      const id = nextId(faqBlock.text);
      toc.push({ id, text: faqBlock.text });
      out.push(`<h2 id="${id}" class="article-h2 article-h2--faq">${escapeHtml(faqBlock.text)}</h2>`);
    }
    const rest = blocks.slice(faqStart + 1);
    let itemsHtml = "";
    let itemOpen = false;
    let listOpen = false;

    const closeItem = () => {
      if (itemOpen) {
        itemsHtml += "</div></div>";
        itemOpen = false;
      }
    };

    for (let index = 0; index < rest.length; index += 1) {
      const block = rest[index];
      if (block.type === "h3") {
        closeItem();
        if (!listOpen) {
          itemsHtml += '<div class="faq-list">';
          listOpen = true;
        }
        const id = nextId(block.text);
        itemsHtml += `<div class="faq-item"><h3 id="${id}" class="faq-item__q">${escapeHtml(block.text)}</h3><div class="faq-item__a">`;
        itemOpen = true;
      } else if (block.type === "p") {
        if (itemOpen) {
          itemsHtml += `<p>${block.html.trim()}</p>`;
        } else {
          // Intro sentence immediately under the FAQ heading, before the first question.
          out.push(`<p>${block.html.trim()}</p>`);
        }
      } else if (block.type === "list") {
        if (itemOpen) itemsHtml += renderList(block);
        else out.push(renderList(block));
      } else if (block.type === "table") {
        if (itemOpen) itemsHtml += renderTable(block);
        else out.push(renderTable(block));
      }
    }
    closeItem();
    if (listOpen) itemsHtml += "</div>";
    if (itemsHtml) out.push(itemsHtml);
  }

  return { html: out.join("\n"), toc };
}
