/** Shared client-side search helpers for the search page and homepage suggestions. */

export interface SearchEntry {
  type: "league" | "match";
  title: string;
  subtitle: string;
  url: string;
  logo: string;
  keywords: string;
}

export interface SearchIndex {
  generatedAt: number;
  entries: SearchEntry[];
}

/** Lowercase and strip accents so "atletico" finds "Atlético". */
function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/gu, "");
}

/** Words are compared by prefix, so "ars" finds Arsenal but never "bears". */
function words(value: string): string[] {
  return fold(value)
    .split(/[^a-z0-9]+/u)
    .filter(Boolean);
}

function hasPrefix(list: string[], token: string): boolean {
  for (const word of list) {
    if (word.startsWith(token)) return true;
  }
  return false;
}

function scoreEntry(entry: SearchEntry, query: string, rawQuery: string, tokens: string[]): number {
  const title = fold(entry.title);
  const keywordsText = fold(entry.keywords);
  const titleWords = words(entry.title);
  const keywordWords = words(entry.keywords);

  // Every word of the query must match the beginning of at least one word in the
  // title or keyword text. This prevents mid-word noise such as "ars" matching
  // "bears" or "cougars".
  if (!tokens.every((token) => hasPrefix(titleWords, token) || hasPrefix(keywordWords, token))) return 0;

  let score = entry.type === "league" ? 3 : 1;
  if (title === query) score += 30;
  if (title.startsWith(query)) score += 14;
  else if (titleWords.some((word) => word.startsWith(query))) score += 8;
  // Reward the original phrase as typed, keeping symbols such as "a&m" intact.
  if (rawQuery.length >= 2 && (title.includes(rawQuery) || keywordsText.includes(rawQuery))) score += 12;
  for (const token of tokens) {
    if (hasPrefix(titleWords, token)) score += 3;
    if (hasPrefix(keywordWords, token)) score += 1;
  }
  return score;
}

/** Rank leagues and matches for a query; returns an empty array for blank input. */
export function searchEntries(entries: SearchEntry[], rawQuery: string, limit = 40): SearchEntry[] {
  // Split on spaces and punctuation so "a&m" becomes the words "a" + "m".
  const tokens = [...new Set(words(rawQuery))];
  if (!tokens.length) return [];
  const query = tokens.join(" ");
  const rawQueryFolded = fold(rawQuery.trim()).replace(/\s+/gu, " ");
  return entries
    .map((entry) => ({ entry, score: scoreEntry(entry, query, rawQueryFolded, tokens) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))
    .slice(0, limit)
    .map((item) => item.entry);
}
