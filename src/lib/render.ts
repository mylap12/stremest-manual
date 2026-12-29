/**
 * Shared schedule renderer used by Astro at build time and by the browser
 * refresh script. Keep it free of Node-only APIs.
 */
import {
  countdown,
  dayLabelET,
  dayShortET,
  escapeAttr,
  escapeHtml,
  etDayKey,
  initials,
  matchStatus,
  statusLabel,
  timeWithZoneET,
  type MatchStatus
} from "./format";
import { leagueLogo, leagueShortLabel } from "./league-assets";
import type { Match } from "./normalize";
import { matchPath } from "./slug";
import { lookupTeamLogo, type TeamLogoMap } from "./teams";

export interface BoardRenderOptions {
  now?: number;
  teamLogos: TeamLogoMap;
  /** Optional link resolver; defaults to the canonical static match URL. */
  matchHref?: (match: Match) => string;
}

interface DayGroup {
  key: string;
  timestamp: number;
  matches: Match[];
}

const PLAY_ICON =
  '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6.5 4.2v11.6L16 10z" fill="currentColor"/></svg>';

function statusClass(status: MatchStatus): string {
  return status === "live" ? "is-live" : status === "finished" ? "is-final" : "is-upcoming";
}

function statusText(status: MatchStatus): string {
  return status === "live" ? "Live" : status === "finished" ? "Final" : "Upcoming";
}

function renderTeam(name: string, teamLogos: TeamLogoMap): string {
  const logo = lookupTeamLogo(teamLogos, name);
  const visual = logo
    ? `<img class="team__logo" src="${escapeAttr(logo)}" alt="" width="44" height="44" loading="lazy" decoding="async">`
    : `<span class="team__monogram" aria-hidden="true">${escapeHtml(initials(name))}</span>`;
  return `<span class="team">${visual}<span class="team__name">${escapeHtml(name)}</span></span>`;
}

function teamSearchText(match: Match): string {
  return [match.title, match.teamA, match.teamB, match.leagueName, match.tag, leagueShortLabel(match.leagueSlug)]
    .join(" ")
    .toLowerCase();
}

function renderMatchCard(match: Match, options: BoardRenderOptions): string {
  const now = options.now ?? Date.now();
  const status = matchStatus(match, now);
  const isLive = status === "live";
  const isUpcoming = status === "upcoming";
  const href = options.matchHref
    ? options.matchHref(match)
    : matchPath({ id: match.id, title: match.title, startTime: match.startTime });
  const label = match.leagueName || leagueShortLabel(match.leagueSlug);
  const logo = leagueLogo(match.leagueSlug);

  const statusSub = isUpcoming
    ? `Starts in ${countdown(match.startTime, now).text}`
    : isLive
      ? match.score?.clock || "In progress"
      : match.score
        ? "Final score"
        : "Event ended";

  let body = "";
  if (match.teamA && match.teamB) {
    // The feed often includes a placeholder 0–0 score before kick-off. Never show a
    // score for an upcoming event; use "vs" until the event is live or finished.
    const showScore = Boolean(match.score) && !isUpcoming;
    const middle = showScore
      ? `<span class="match-card__score" aria-label="Score">${escapeHtml(match.score!.home)}<i>–</i>${escapeHtml(match.score!.away)}</span>`
      : `<span class="match-card__vs" aria-hidden="true">vs</span>`;
    body = `
      <div class="match-card__teams">
        ${renderTeam(match.teamA, options.teamLogos)}
        ${middle}
        ${renderTeam(match.teamB, options.teamLogos)}
      </div>`;
  } else {
    body = `
      <div class="match-card__event">
        <img class="match-card__event-logo" src="${escapeAttr(logo)}" alt="" width="40" height="40" loading="lazy" decoding="async">
        <span class="match-card__event-name">${escapeHtml(match.title)}</span>
      </div>`;
  }

  const countdownAttr = isUpcoming ? ` data-countdown="${match.startTime}"` : "";

  return `
  <article class="match-card ${statusClass(status)}" data-match-id="${escapeAttr(match.id)}" data-status="${status}" data-start="${match.startTime}" data-end="${match.endTime}" data-league="${escapeAttr(match.leagueSlug)}" data-search="${escapeAttr(teamSearchText(match))}">
    <a class="match-card__link" href="${escapeAttr(href)}">
      <div class="match-card__top">
        <span class="match-card__league">
          <img src="${escapeAttr(logo)}" alt="" width="22" height="22" loading="lazy" decoding="async">
          <span>${escapeHtml(label)}</span>
        </span>
        <span class="status-pill status-pill--${status}"><i aria-hidden="true"></i>${statusText(status)}</span>
      </div>
      ${body}
      <div class="match-card__bottom">
        <span class="match-card__when">
          <strong>${escapeHtml(dayShortET(match.startTime))} · ${escapeHtml(timeWithZoneET(match.startTime))}</strong>
          <span class="match-card__sub"${countdownAttr}>${escapeHtml(statusSub)}</span>
        </span>
        <span class="match-card__cta">${isUpcoming ? "View match" : isLive ? "Watch live" : "Match page"} ${PLAY_ICON}</span>
      </div>
    </a>
  </article>`;
}

function groupByDay(matches: Match[], now: number): DayGroup[] {
  void now;
  const groups: DayGroup[] = [];
  const index = new Map<string, DayGroup>();
  for (const match of matches) {
    const key = etDayKey(match.startTime);
    let group = index.get(key);
    if (!group) {
      group = { key, timestamp: match.startTime, matches: [] };
      index.set(key, group);
      groups.push(group);
    }
    group.matches.push(match);
  }
  return groups;
}

function renderDayHeading(timestamp: number, count: number, now: number): string {
  const relative = dayLabelET(timestamp, now);
  const short = dayShortET(timestamp);
  const isRelative = relative === "Today" || relative === "Tomorrow" || relative === "Yesterday";
  const title = isRelative
    ? `${escapeHtml(relative)} <span class="match-day__date">${escapeHtml(short)}</span>`
    : escapeHtml(short);
  const noun = count === 1 ? "event" : "events";
  return `
    <div class="match-day__head">
      <h2 class="match-day__title">${title}</h2>
      <span class="match-day__count" data-day-count>${count} ${noun}</span>
    </div>`;
}

/** Render the full board markup (empty state + day groups). */
export function renderMatchBoard(matches: Match[], options: BoardRenderOptions & { emptyTitle?: string; emptyText?: string }): string {
  const now = options.now ?? Date.now();
  const groups = groupByDay(matches, now);
  const emptyTitle = options.emptyTitle || "No events are listed right now";
  const emptyText =
    options.emptyText || "The schedule feed does not currently include an event matching this view. Check back soon.";
  const empty = `
    <div class="match-empty" data-empty ${matches.length ? "hidden" : ""}>
      <div class="match-empty__icon" aria-hidden="true">
        <svg viewBox="0 0 64 64" width="64" height="64" focusable="false"><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" stroke-width="3"/><path d="M32 18v16l11 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 32h5M49 32h5M32 10v5M32 49v5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>
      </div>
      <h2>${escapeHtml(emptyTitle)}</h2>
      <p>${escapeHtml(emptyText)}</p>
      <a class="btn btn--outline" href="/schedule/">View full schedule</a>
    </div>`;
  if (!matches.length) {
    return `${empty}<div class="match-groups" data-groups hidden></div>`;
  }
  const groupsHtml = groups
    .map(
      (group) => `
      <section class="match-day" data-day="${escapeAttr(group.key)}">
        ${renderDayHeading(group.timestamp, group.matches.length, now)}
        <div class="match-list">
          ${group.matches.map((match) => renderMatchCard(match, options)).join("")}
        </div>
      </section>`
    )
    .join("");

  return `${empty}<div class="match-groups" data-groups>${groupsHtml}</div>`;
}

/** Render only the list wrappers for client refreshes (keeps empty element from server). */
export function renderMatchGroups(matches: Match[], options: BoardRenderOptions): string {
  const now = options.now ?? Date.now();
  if (!matches.length) return "";
  return groupByDay(matches, now)
    .map(
      (group) => `
      <section class="match-day" data-day="${escapeAttr(group.key)}">
        ${renderDayHeading(group.timestamp, group.matches.length, now)}
        <div class="match-list">
          ${group.matches.map((match) => renderMatchCard(match, options)).join("")}
        </div>
      </section>`
    )
    .join("");
}

export { statusLabel };
