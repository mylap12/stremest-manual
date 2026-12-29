/**
 * Schedule pages: filters, search, countdowns and live API refresh.
 * Initial cards are server-rendered; this script only enhances them.
 */
import {
  fetchBuiltMatchPaths,
  fetchLiveMatches,
  fetchTeamLogos,
  matchHref
} from "../lib/client-data";
import { countdown, matchStatus, timeET } from "../lib/format";
import { sortMatches, type Match } from "../lib/normalize";
import { renderMatchGroups } from "../lib/render";
import type { TeamLogoMap } from "../lib/teams";

type BoardMode = "all" | "league" | "live" | "upcoming";
type FilterValue = "all" | "live" | "upcoming" | "finished";

const REFRESH_MS = 45_000;

function readMode(value: string | undefined): BoardMode {
  return value === "league" || value === "live" || value === "upcoming" ? value : "all";
}

function datasetForMode(all: Match[], mode: BoardMode, league: string, now: number): Match[] {
  let matches = all;
  if (mode === "league" && league) matches = matches.filter((match) => match.leagueSlug === league);
  if (mode === "live" || mode === "upcoming") {
    matches = matches.filter((match) => matchStatus(match, now) === mode);
  }
  return sortMatches(matches, now);
}

function initBoard(root: HTMLElement): void {
  const mode = readMode(root.dataset.mode);
  const league = root.dataset.league || "";
  const board = root.querySelector<HTMLElement>("[data-board]");
  if (!board) return;
  const searchInput = root.querySelector<HTMLInputElement>("[data-schedule-search]");
  const filterButtons = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-filter]"));
  const refreshButton = root.querySelector<HTMLButtonElement>("[data-refresh]");
  const updatedEl = root.querySelector<HTMLElement>("[data-updated]");
  const emptyState = root.querySelector<HTMLElement>("[data-empty]");
  const emptyTitle = emptyState?.querySelector<HTMLElement>("h2");
  const emptyText = emptyState?.querySelector<HTMLElement>("p");

  const state = {
    filter: (mode === "live" || mode === "upcoming" ? mode : "all") as FilterValue,
    query: "",
    lastFetchedAt: Number(root.dataset.fetchedAt || 0),
    lastAttemptAt: Date.now(),
    loading: false,
    teamLogos: null as TeamLogoMap | null,
    builtPaths: undefined as Set<string> | null | undefined
  };

  function cards(): HTMLElement[] {
    return Array.from(board!.querySelectorAll<HTMLElement>(".match-card"));
  }

  function updateCounts(): void {
    const all = cards();
    const counts: Record<FilterValue, number> = { all: all.length, live: 0, upcoming: 0, finished: 0 };
    for (const card of all) {
      const status = card.dataset.status as FilterValue;
      if (status === "live" || status === "upcoming" || status === "finished") counts[status] += 1;
    }
    root!.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
      const key = el.dataset.count as FilterValue;
      if (key in counts) el.textContent = String(counts[key]);
    });
    for (const button of filterButtons) {
      const active = button.dataset.filter === state.filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    }
  }

  function applyFilters(): void {
    const tokens = state.query.split(/\s+/u).filter(Boolean);
    const cardsList = cards();
    let visibleTotal = 0;
    for (const card of cardsList) {
      const statusOk = state.filter === "all" || card.dataset.status === state.filter;
      const haystack = card.dataset.search || "";
      const searchOk = tokens.every((token) => haystack.includes(token));
      const visible = statusOk && searchOk;
      card.hidden = !visible;
      if (visible) visibleTotal += 1;
    }
    board!.querySelectorAll<HTMLElement>(".match-day").forEach((day) => {
      const visible = Array.from(day.querySelectorAll<HTMLElement>(".match-card")).filter((card) => !card.hidden).length;
      day.hidden = visible === 0;
      const countEl = day.querySelector<HTMLElement>("[data-day-count]");
      if (countEl) countEl.textContent = `${visible} ${visible === 1 ? "event" : "events"}`;
    });
    const groups = board!.querySelector<HTMLElement>("[data-groups]");
    if (groups) groups.hidden = visibleTotal === 0;
    if (emptyState) emptyState.hidden = visibleTotal !== 0;
    updateCounts();
  }

  function setUpdatedLabel(text: string): void {
    if (updatedEl) updatedEl.textContent = text;
  }

  function showUpdatedTime(): void {
    if (state.lastFetchedAt) setUpdatedLabel(`Schedule updated ${timeET(state.lastFetchedAt)} ET`);
  }

  function tickCountdowns(): void {
    const now = Date.now();
    root!.querySelectorAll<HTMLElement>("[data-countdown]").forEach((el) => {
      const target = Number(el.dataset.countdown);
      if (!Number.isFinite(target)) return;
      const remaining = countdown(target, now);
      el.textContent = remaining.totalMs > 0 ? `Starts in ${remaining.text}` : "Starting now";
    });
  }

  async function refresh(manual = false): Promise<void> {
    if (state.loading) return;
    state.loading = true;
    state.lastAttemptAt = Date.now();
    if (refreshButton) refreshButton.disabled = true;
    const previousLabel = updatedEl?.textContent || "";
    if (manual) setUpdatedLabel("Refreshing schedule…");

    try {
      const teamsPromise: Promise<TeamLogoMap> = state.teamLogos
        ? Promise.resolve(state.teamLogos)
        : fetchTeamLogos();
      // Only static match pages listed in this manifest exist on GitHub Pages.
      // New or rescheduled matches discovered live use the /watch/ fallback player.
      const builtPathsPromise: Promise<Set<string> | null> =
        state.builtPaths !== undefined ? Promise.resolve(state.builtPaths) : fetchBuiltMatchPaths();
      const [matches, teamLogos, builtPaths] = await Promise.all([
        fetchLiveMatches(),
        teamsPromise,
        builtPathsPromise
      ]);
      state.teamLogos = teamLogos;
      state.builtPaths = builtPaths;
      state.lastFetchedAt = Date.now();
      root!.dataset.fetchedAt = String(state.lastFetchedAt);

      const filtered = datasetForMode(matches, mode, league, state.lastFetchedAt);
      const groups = board!.querySelector<HTMLElement>("[data-groups]");
      if (groups) {
        groups.innerHTML = renderMatchGroups(filtered, {
          now: state.lastFetchedAt,
          teamLogos,
          matchHref: (match) => matchHref(match, state.builtPaths ?? null)
        });
      }
      if (emptyTitle) emptyTitle.textContent = root!.dataset.emptyTitle || emptyTitle.textContent || "";
      if (emptyText) emptyText.textContent = root!.dataset.emptyText || emptyText.textContent || "";
      showUpdatedTime();
      applyFilters();
      tickCountdowns();
    } catch {
      setUpdatedLabel(previousLabel || "Live refresh unavailable — showing the last saved schedule");
    } finally {
      state.loading = false;
      if (refreshButton) refreshButton.disabled = false;
    }
  }

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.filter as FilterValue | undefined;
      if (!value) return;
      state.filter = value;
      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      state.query = searchInput.value.trim().toLowerCase();
      applyFilters();
    });
  }

  if (refreshButton) {
    refreshButton.addEventListener("click", () => {
      void refresh(true);
    });
  }

  showUpdatedTime();
  applyFilters();
  tickCountdowns();
  window.setInterval(tickCountdowns, 1000);

  // Only poll while the tab is visible; refresh immediately when returning to a stale tab.
  window.setInterval(() => {
    if (document.visibilityState === "visible" && Date.now() - state.lastAttemptAt >= REFRESH_MS) void refresh(false);
  }, 15_000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - state.lastAttemptAt >= REFRESH_MS) void refresh(false);
  });
}

export function initSchedules(): void {
  document.querySelectorAll<HTMLElement>("[data-schedule-root]").forEach(initBoard);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initSchedules, { once: true });
} else {
  initSchedules();
}
