/**
 * Match page player. Nothing is requested from a stream provider until the
 * visitor presses "Watch stream". On demand it resolves the match's sources
 * through the ReedStreams API (primary + fallback origin), lists every server
 * and loads the selected embed in the iframe.
 */
import { countdown, matchStatus, safeHttpsUrl } from "../lib/format";
import { API } from "../lib/site";

interface MatchSource {
  id: string;
  source: string;
  embedUrl: string;
  name: string;
  quality: string;
  streamNo: number;
}

interface ResolvedStream {
  url: string;
  quality: string;
  provider: string;
  referrerPolicy: string;
}

interface RawStream {
  embedUrl?: string;
  url?: string;
  quality?: string;
  hd?: boolean;
  displayLabel?: string;
  sourceName?: string;
  language?: string;
  name?: string;
  referrerPolicy?: string;
}

const DEFAULT_REFERRER_POLICY = "no-referrer-when-downgrade";
const OVERLAY_TIMEOUT_MS = 12_000;
const REQUEST_TIMEOUT_MS = 9_000;

function text(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";
}

async function fetchJson(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      mode: "cors",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    window.clearTimeout(timer);
  }
}

function extractStreamList(data: unknown): RawStream[] {
  if (!data) return [];
  if (Array.isArray(data)) return data as RawStream[];
  if (typeof data !== "object") return [];
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.streams) && record.streams.length) return record.streams as RawStream[];
  const list: RawStream[] = [];
  if (Array.isArray(record.mainStreams)) list.push(...(record.mainStreams as RawStream[]));
  if (Array.isArray(record.extraStreams)) list.push(...(record.extraStreams as RawStream[]));
  return list;
}

function toResolved(raw: RawStream): ResolvedStream | null {
  if (!raw || typeof raw !== "object") return null;
  const url = safeHttpsUrl(raw.embedUrl || raw.url);
  if (!url) return null;
  const quality = text(raw.quality) || (raw.hd ? "HD" : "");
  const provider = text(raw.displayLabel) || text(raw.sourceName) || text(raw.language) || text(raw.name);
  return {
    url,
    quality,
    provider,
    referrerPolicy: text(raw.referrerPolicy) || DEFAULT_REFERRER_POLICY
  };
}

async function fetchSourceStreams(source: MatchSource): Promise<ResolvedStream[]> {
  if (!source.source || !source.id) return [];
  for (const origin of [API.primaryOrigin, API.fallbackOrigin]) {
    try {
      const url = `${origin}${API.streamPath}/${encodeURIComponent(source.source)}/${encodeURIComponent(source.id)}`;
      const data = await fetchJson(url);
      const streams = extractStreamList(data)
        .map(toResolved)
        .filter((item): item is ResolvedStream => Boolean(item));
      if (streams.length) return streams;
    } catch {
      // Try the fallback origin, then fall through to the feed's embedUrl.
    }
  }
  const fallback = safeHttpsUrl(source.embedUrl);
  if (fallback) {
    return [
      {
        url: fallback,
        quality: source.quality || "",
        provider: source.name || "",
        referrerPolicy: DEFAULT_REFERRER_POLICY
      }
    ];
  }
  return [];
}

async function resolveStreams(sources: MatchSource[]): Promise<ResolvedStream[]> {
  const ordered = [...sources].sort((a, b) => a.streamNo - b.streamNo);
  const groups = await Promise.all(ordered.map((source) => fetchSourceStreams(source)));
  const seen = new Set<string>();
  const streams: ResolvedStream[] = [];
  for (const group of groups) {
    for (const stream of group) {
      if (seen.has(stream.url)) continue;
      seen.add(stream.url);
      streams.push(stream);
    }
  }
  return streams;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  label?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label != null) node.textContent = label;
  return node;
}

export function initPlayer(root: HTMLElement): void {
  if (root.dataset.playerReady === "true") return;
  root.dataset.playerReady = "true";
  let sources: MatchSource[] = [];
  try {
    sources = JSON.parse(root.dataset.sources || "[]") as MatchSource[];
  } catch {
    sources = [];
  }
  if (!Array.isArray(sources)) sources = [];

  const posterNode = root.querySelector<HTMLElement>("[data-poster]");
  const frameWrapNode = root.querySelector<HTMLElement>("[data-frame-wrap]");
  const frameNode = root.querySelector<HTMLIFrameElement>("[data-frame]");
  const overlayNode = root.querySelector<HTMLElement>("[data-overlay]");
  const playButtonNode = root.querySelector<HTMLButtonElement>("[data-play]");
  const serversNode = root.querySelector<HTMLElement>("[data-servers]");
  const reloadButtonNode = root.querySelector<HTMLButtonElement>("[data-reload]");
  const hint = root.querySelector<HTMLElement>("[data-player-hint]");

  if (!posterNode || !frameWrapNode || !frameNode || !overlayNode || !playButtonNode || !serversNode || !reloadButtonNode) {
    return;
  }
  // Non-null aliases so nested functions keep the narrowed types.
  const poster = posterNode;
  const frameWrap = frameWrapNode;
  const frame = frameNode;
  const overlay = overlayNode;
  const playButton = playButtonNode;
  const serversEl = serversNode;
  const reloadButton = reloadButtonNode;

  const state = {
    streams: [] as ResolvedStream[],
    activeIndex: -1,
    resolving: false,
    overlayTimer: 0 as number
  };

  function clearOverlayTimer(): void {
    if (state.overlayTimer) {
      window.clearTimeout(state.overlayTimer);
      state.overlayTimer = 0;
    }
  }

  function showFrame(): void {
    poster.hidden = true;
    frameWrap.hidden = false;
    if (hint) hint.hidden = true;
  }

  function showOverlaySpinner(message: string): void {
    clearOverlayTimer();
    overlay.replaceChildren();
    overlay.className = "player__overlay";
    const spinner = el("div", "player__spinner");
    spinner.setAttribute("aria-hidden", "true");
    overlay.append(spinner, el("p", "player__overlay-text", message));
    state.overlayTimer = window.setTimeout(hideOverlay, OVERLAY_TIMEOUT_MS);
  }

  function hideOverlay(): void {
    clearOverlayTimer();
    overlay.classList.add("is-hidden");
  }

  function showOverlayMessage(title: string, message: string, actionLabel?: string, onAction?: () => void): void {
    clearOverlayTimer();
    overlay.replaceChildren();
    overlay.className = "player__overlay player__overlay--message";
    overlay.append(el("p", "player__overlay-title", title), el("p", "player__overlay-text", message));
    if (actionLabel && onAction) {
      const button = el("button", "btn btn--red btn--sm", actionLabel);
      button.type = "button";
      button.addEventListener("click", onAction);
      overlay.append(button);
      // The poster's play button is hidden at this point; keep keyboard focus in the dialog.
      window.setTimeout(() => button.focus({ preventScroll: true }), 0);
    }
  }

  function serverLabel(index: number): string {
    return `Server ${index + 1}`;
  }

  function syncServerButtons(): void {
    serversEl.querySelectorAll<HTMLButtonElement>("button").forEach((button, index) => {
      const active = index === state.activeIndex;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function loadStream(index: number, forceReload = false): void {
    const stream = state.streams[index];
    if (!stream) return;
    state.activeIndex = index;
    syncServerButtons();
    showFrame();
    showOverlaySpinner(`Loading ${serverLabel(index)}…`);
    frame.setAttribute("referrerpolicy", stream.referrerPolicy || DEFAULT_REFERRER_POLICY);
    if (forceReload) {
      frame.src = "about:blank";
      window.setTimeout(() => {
        frame.src = stream.url;
      }, 60);
    } else {
      frame.src = stream.url;
    }
  }

  frame.addEventListener("load", () => {
    const current = frame.getAttribute("src") || "";
    if (current && current !== "about:blank") hideOverlay();
  });

  function renderServers(): void {
    serversEl.replaceChildren();
    serversEl.hidden = state.streams.length === 0;
    reloadButton.hidden = state.streams.length === 0;
    state.streams.forEach((stream, index) => {
      const button = el("button", "server-btn");
      button.type = "button";
      button.setAttribute("aria-pressed", "false");
      button.append(el("span", "server-btn__label", serverLabel(index)));
      if (stream.quality) button.append(el("span", "server-btn__quality", stream.quality));
      const tooltip = [stream.provider, stream.quality].filter(Boolean).join(" · ");
      if (tooltip) button.title = tooltip;
      button.addEventListener("click", () => loadStream(index));
      serversEl.append(button);
    });
  }

  async function start(): Promise<void> {
    if (state.resolving) return;
    state.resolving = true;
    playButton.disabled = true;
    serversEl.hidden = true;
    reloadButton.hidden = true;
    showFrame();
    showOverlaySpinner("Finding working servers…");

    try {
      const streams = await resolveStreams(sources);
      state.streams = streams;
      if (!streams.length) {
        showOverlayMessage(
          "No working servers yet",
          "Streams are usually added shortly before the event starts. Please try again in a moment.",
          "Try again",
          () => {
            void start();
          }
        );
        return;
      }
      renderServers();
      loadStream(0);
      // The poster button is now hidden; move keyboard focus into the player.
      window.setTimeout(() => frame.focus({ preventScroll: true }), 0);
    } catch {
      showOverlayMessage("Could not load streams", "Check your connection and try again.", "Try again", () => {
        void start();
      });
    } finally {
      state.resolving = false;
      playButton.disabled = false;
    }
  }

  playButton.addEventListener("click", () => {
    void start();
  });

  reloadButton.addEventListener("click", () => {
    if (state.activeIndex >= 0) loadStream(state.activeIndex, true);
  });
}

/** Live status pill + countdown on the match page (status shifts without a reload). */
export function initMatchStatusTicker(): void {
  if (document.documentElement.dataset.matchStatusTicker === "on") return;
  const nodes = document.querySelectorAll<HTMLElement>("[data-match-status]");
  if (!nodes.length) return;
  const start = Number(nodes[0].dataset.start);
  const end = Number(nodes[0].dataset.end);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return;
  document.documentElement.dataset.matchStatusTicker = "on";

  const update = (): void => {
    const status = matchStatus({ startTime: start, endTime: end }, Date.now());
    const label = status === "live" ? "LIVE" : status === "finished" ? "FINAL" : "UPCOMING";
    const detail =
      status === "live"
        ? "In progress"
        : status === "finished"
          ? "This event has ended"
          : `Starts in ${countdown(start, Date.now()).text} ET`;
    nodes.forEach((node) => {
      node.classList.remove("status-pill--live", "status-pill--upcoming", "status-pill--finished");
      node.classList.add(`status-pill--${status}`);
      const textEl = node.querySelector<HTMLElement>("[data-status-label]");
      if (textEl) textEl.textContent = label;
    });
    const sub = document.querySelector<HTMLElement>("[data-match-status-sub]");
    if (sub) sub.textContent = detail;
    const cta = document.querySelector<HTMLElement>("[data-match-cta]");
    if (cta) cta.textContent = status === "finished" ? "Match page" : status === "live" ? "Watch live" : "View match";
  };

  update();
  window.setInterval(update, 1000);
}

export function initPlayers(): void {
  document.querySelectorAll<HTMLElement>("[data-player]").forEach(initPlayer);
  initMatchStatusTicker();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPlayers, { once: true });
} else {
  initPlayers();
}
