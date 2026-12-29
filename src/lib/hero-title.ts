/**
 * Split the homepage H1 at its natural phrase boundary so mobile and desktop
 * use the same intentional two-line break:
 *   "StreamEast – Free" / "Live Sports Streaming"
 * Joining `first` and `rest` with a single space reproduces the exact title.
 */
export interface HeroTitleLines {
  first: string;
  rest: string;
}

export function splitHeroTitle(title: string): HeroTitleLines {
  const clean = title.trim().replace(/\s+/gu, " ");
  const words = clean.split(" ").filter(Boolean);
  if (words.length <= 3) return { first: clean, rest: "" };
  return {
    first: words.slice(0, 3).join(" "),
    rest: words.slice(3).join(" ")
  };
}
