import type { LeagueSlug } from "./leagues";

export interface ClassifiableMatch {
  leagueId?: string | null;
  leagueName?: string | null;
  tag?: string | null;
  category?: string | null;
  title?: string | null;
}

/**
 * Assign every event to exactly one fixed league page.
 * Rules are deliberately explicit and ordered: the feed mixes categories,
 * league IDs and tags between providers (for example TNA is tagged as
 * wrestling but carries league_id "mma").
 */
export function classifyLeague(match: ClassifiableMatch): LeagueSlug {
  const id = String(match.leagueId ?? "").trim().toLowerCase();
  const name = String(match.leagueName ?? "").trim().toLowerCase();
  const tag = String(match.tag ?? "").trim().toLowerCase();
  const category = String(match.category ?? "").trim().toLowerCase();
  const title = String(match.title ?? "").trim().toLowerCase();
  const hay = `${id} ${name} ${tag} ${title}`.replace(/\s+/gu, " ");

  // Wrestling promotions first: they share the "fight" category with MMA/boxing.
  if (id === "aew" || /\baew\b|all elite wrestling|aew dynamite|aew collision|aew rampage/u.test(hay)) {
    return "aew";
  }
  if (
    id === "wwe" ||
    /\bwwe\b|smackdown|wrestlemania|royal rumble|summerslam|survivor series|monday night raw|wwe raw|wwe nxt/u.test(
      hay
    )
  ) {
    return "wwe";
  }
  if (id === "boxing" || /\bboxing\b/u.test(hay)) {
    return "boxing";
  }
  if (/\btna\b|impact wrestling|total nonstop action/u.test(hay) || (category === "fight" && /\bwrestling\b/u.test(tag))) {
    return "other";
  }
  if (
    ["ufc", "mma", "bellator", "pfl"].includes(id) ||
    /\bufc\b|\bmma\b|mixed martial arts|fight night|bellator|\bpfl\b/u.test(hay)
  ) {
    return "ufc-mma";
  }

  if (id === "wnba" || /\bwnba\b/u.test(hay)) {
    return "wnba";
  }
  if (
    ["college-basketball", "ncaab", "ncaa-basketball", "cbb", "mens-college-basketball"].includes(id) ||
    /\bncaab\b|college basketball|march madness|ncaa basketball/u.test(hay)
  ) {
    return "ncaab";
  }
  if (id === "nba" || /\bnba\b/u.test(hay)) {
    return "nba";
  }

  if (
    ["college-football", "ncaa-football", "ncaaf", "cfb", "ncaa"].includes(id) ||
    /\bcfb\b|\bncaaf\b|college football|ncaa football/u.test(hay)
  ) {
    return "cfb";
  }
  if (id === "nfl" || /\bnfl\b/u.test(hay)) {
    return "nfl";
  }

  if (id === "mlb" || category === "baseball" || /\bmlb\b|major league baseball|world series/u.test(hay)) {
    return "mlb";
  }
  if (id === "nhl" || category === "hockey" || /\bnhl\b|stanley cup|ice hockey/u.test(hay)) {
    return "nhl";
  }

  if (
    category === "football" ||
    category === "soccer" ||
    /premier league|la liga|laliga|serie a|ligue 1|bundesliga|major league soccer|\bmls\b|champions league|europa league|conference league|uefa|copa america|copa libertadores|club world cup/u.test(
      hay
    )
  ) {
    return "soccer";
  }

  if (
    category === "motor-sports" ||
    category === "motorsport" ||
    category === "motor sports" ||
    ["f1", "formula-1", "formula-one", "formula 1", "motogp", "nascar", "indycar", "wec", "wrc"].includes(id) ||
    /\bf1\b|formula 1|formula one|grand prix|nascar|motogp|indycar/u.test(hay)
  ) {
    return "f1";
  }

  if (
    category === "golf" ||
    ["golf", "pga", "pga-tour", "lpga", "liv-golf", "dp-world-tour"].includes(id) ||
    /\bgolf\b|\bpga\b|lpga|ryder cup|presidents cup/u.test(hay)
  ) {
    return "golf";
  }

  if (
    category === "tennis" ||
    ["tennis", "atp", "wta", "itf", "atp-tour", "wta-tour"].includes(id) ||
    /\btennis\b|wimbledon|roland garros|\batp\b|\bwta\b|davis cup|billie jean king cup/u.test(hay)
  ) {
    return "tennis";
  }

  return "other";
}
