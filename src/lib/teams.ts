import teamData from "../data/teams.json";

export type TeamLogoMap = Record<string, string>;

/** Server-side alias -> local WebP path map. The client loads /data/teams.json. */
export const TEAM_LOGOS: TeamLogoMap = teamData.aliases as TeamLogoMap;

/**
 * Normalize a team name the same way scripts/sync-logos.py builds alias keys.
 * "Brighton & Hove Albion" -> "brighton and hove albion"
 * "Atlético Madrid" -> "atletico madrid"
 */
export function normalizeTeamKey(name: string): string {
  return String(name ?? "")
    .toLowerCase()
    .replace(/&/gu, " and ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/[^a-z0-9]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
}

export function lookupTeamLogo(logos: TeamLogoMap | null | undefined, name: string): string {
  if (!logos || !name) return "";
  const path = logos[normalizeTeamKey(name)];
  // Only local assets are ever accepted.
  return typeof path === "string" && path.startsWith("/logos/teams/") ? path : "";
}

export function getTeamLogo(name: string): string {
  return lookupTeamLogo(TEAM_LOGOS, name);
}
