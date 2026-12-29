/**
 * Live fallback player (/watch/?id=...). Used only when a match discovered from
 * the live ReedStreams feed does not have a static /matches/.../ page yet
 * (for example, a late addition or a rescheduled game while a build was delayed).
 * It is noindex and is replaced by the canonical static page on the next build.
 */
import {
  fetchBuiltMatchPaths,
  fetchLiveMatches,
  fetchSnapshotMatches,
  fetchTeamLogos
} from "../lib/client-data";
import {
  countdown,
  dateShortET,
  dayLabelET,
  dayLongET,
  initials,
  matchStatus,
  timeWithZoneET
} from "../lib/format";
import { leagueLogo } from "../lib/league-assets";
import { getLeague } from "../lib/leagues";
import type { Match } from "../lib/normalize";
import { SITE } from "../lib/site";
import { matchPath } from "../lib/slug";
import { lookupTeamLogo, type TeamLogoMap } from "../lib/teams";
import { initMatchStatusTicker, initPlayer } from "./player";

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function linkEl(className: string, href: string, text: string): HTMLAnchorElement {
  const link = h("a", className, text);
  link.href = href;
  return link;
}

function icon(pathData: string, viewBox: string, size: number, filled = true): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", pathData);
  if (filled) {
    path.setAttribute("fill", "currentColor");
  } else {
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
  }
  svg.append(path);
  return svg;
}

function crumb(label: string, href?: string): HTMLLIElement {
  const li = h("li");
  if (href) {
    li.append(linkEl("", href, label));
  } else {
    const span = h("span", undefined, label);
    span.setAttribute("aria-current", "page");
    li.append(span);
  }
  return li;
}

function renderWatchMessage(
  root: HTMLElement,
  title: string,
  message: string,
  actions: { label: string; href: string; primary?: boolean }[]
): void {
  const shell = h("div", "container watch-shell");
  const empty = h("div", "match-empty");
  const iconWrap = h("div", "match-empty__icon");
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.innerHTML =
    '<svg viewBox="0 0 64 64" width="64" height="64" focusable="false"><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" stroke-width="3"/><path d="M32 18v16l11 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 32h5M49 32h5M32 10v5M32 49v5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  empty.append(iconWrap, h("h1", undefined, title), h("p", undefined, message));
  const actionRow = h("div", "center-actions");
  for (const action of actions) {
    actionRow.append(linkEl(`btn ${action.primary ? "btn--red" : "btn--outline"}`, action.href, action.label));
  }
  empty.append(actionRow);
  shell.append(empty);
  root.replaceChildren(shell);
}

function createTeamSide(name: string, teamLogos: TeamLogoMap): HTMLElement {
  const side = h("div", "player__side");
  const crest = h("span", "player__crest");
  const logo = lookupTeamLogo(teamLogos, name);
  if (logo) {
    const img = document.createElement("img");
    img.src = logo;
    img.alt = "";
    img.width = 80;
    img.height = 80;
    img.decoding = "async";
    crest.append(img);
  } else {
    crest.append(h("span", undefined, initials(name)));
  }
  side.append(crest, h("strong", undefined, name));
  return side;
}

function createPlayer(match: Match, teamLogos: TeamLogoMap, leagueName: string): HTMLElement {
  const status = matchStatus(match, Date.now());
  const player = h("div", "player");
  player.dataset.player = "";
  player.dataset.matchId = match.id;
  player.dataset.matchTitle = match.title;
  player.dataset.sources = JSON.stringify(
    match.sources.map((source) => ({
      id: source.id,
      source: source.source,
      embedUrl: source.embedUrl,
      name: source.name,
      quality: source.quality,
      streamNo: source.streamNo
    }))
  );

  const stage = h("div", "player__stage");

  // Poster
  const poster = h("div", "player__poster");
  poster.dataset.poster = "";
  const posterTop = h("div", "player__poster-top");
  const leagueTag = h("span", "player__league");
  const leagueImg = document.createElement("img");
  leagueImg.src = leagueLogo(match.leagueSlug);
  leagueImg.alt = "";
  leagueImg.width = 26;
  leagueImg.height = 26;
  leagueImg.loading = "lazy";
  leagueImg.decoding = "async";
  leagueTag.append(leagueImg, h("span", undefined, leagueName));

  const badge = h("span", "player__badge");
  const badgeDot = document.createElement("i");
  badgeDot.setAttribute("aria-hidden", "true");
  badge.append(
    badgeDot,
    h("span", undefined, status === "live" ? "Live event" : status === "upcoming" ? "Upcoming event" : "Event ended")
  );
  posterTop.append(leagueTag, badge);

  if (match.teamA && match.teamB) {
    const matchup = h("div", "player__matchup");
    const vs = h("span", "player__vs", "VS");
    vs.setAttribute("aria-hidden", "true");
    matchup.append(createTeamSide(match.teamA, teamLogos), vs, createTeamSide(match.teamB, teamLogos));
    poster.append(posterTop, matchup);
  } else {
    const eventTitle = h("div", "player__event-title");
    const eventIcon = h("span", "player__event-icon");
    const eventImg = document.createElement("img");
    eventImg.src = leagueLogo(match.leagueSlug);
    eventImg.alt = "";
    eventImg.width = 72;
    eventImg.height = 72;
    eventImg.decoding = "async";
    eventIcon.append(eventImg);
    eventTitle.append(eventIcon, h("strong", undefined, match.title));
    poster.append(posterTop, eventTitle);
  }

  const play = h("button", "player__play");
  play.type = "button";
  play.dataset.play = "";
  play.setAttribute("aria-label", `Watch stream for ${match.title}`);
  const playIcon = h("span", "player__play-icon");
  playIcon.setAttribute("aria-hidden", "true");
  playIcon.append(icon("M8 5.2v13.6L19.5 12z", "0 0 24 24", 28));
  const playCopy = h("span", "player__play-copy");
  playCopy.append(h("strong", undefined, "Watch stream"), h("span", undefined, "Click to load the player and servers"));
  play.append(playIcon, playCopy);

  const hint = h(
    "p",
    "player__hint",
    status === "live"
      ? "The stream loads only when you press Watch stream. Pick another server if the first one lags."
      : status === "upcoming"
        ? "Sources may not start until the event begins. The player will still try the servers listed for this match."
        : "This event has finished. You can still try the sources listed for this match."
  );
  hint.dataset.playerHint = "";
  poster.append(play, hint);

  // Frame + overlay
  const frameWrap = h("div", "player__frame-wrap");
  frameWrap.dataset.frameWrap = "";
  frameWrap.hidden = true;
  const frame = document.createElement("iframe");
  frame.className = "player__frame";
  frame.dataset.frame = "";
  frame.title = `${match.title} stream player`;
  frame.setAttribute("allowfullscreen", "");
  frame.setAttribute("allow", "autoplay; fullscreen; encrypted-media; picture-in-picture");
  frame.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
  frame.setAttribute("loading", "lazy");
  const overlay = h("div", "player__overlay is-hidden");
  overlay.dataset.overlay = "";
  overlay.setAttribute("aria-live", "polite");
  frameWrap.append(frame, overlay);
  stage.append(poster, frameWrap);

  // Controls
  const controls = h("div", "player__controls");
  const servers = h("div", "player__servers");
  servers.dataset.servers = "";
  servers.setAttribute("role", "group");
  servers.setAttribute("aria-label", "Stream servers");
  servers.hidden = true;
  const reload = h("button", "player__reload");
  reload.type = "button";
  reload.dataset.reload = "";
  reload.hidden = true;
  reload.append(icon("M16 10a6 6 0 1 1-1.8-4.3M16 4v4h-4", "0 0 20 20", 15, false), document.createTextNode("Reload player"));
  controls.append(servers, reload);

  player.append(
    stage,
    controls,
    h(
      "p",
      "player__note",
      "If a stream is not working, choose another server or reload the player. Stream sources are supplied by third-party providers and can change without notice."
    )
  );
  return player;
}

function renderWatchPage(root: HTMLElement, match: Match, teamLogos: TeamLogoMap): void {
  const league = getLeague(match.leagueSlug);
  const leagueHref = `/league/${league.slug}/`;
  const status = matchStatus(match, Date.now());
  const statusLabel = status === "live" ? "LIVE" : status === "finished" ? "FINAL" : "UPCOMING";
  const statusSub =
    status === "live"
      ? "In progress"
      : status === "finished"
        ? "This event has ended"
        : `Starts in ${countdown(match.startTime, Date.now()).text} ET`;

  document.title = `${match.title} | StreamEast`;

  // Breadcrumb
  const top = h("div", "container match-container");
  const breadcrumb = h("nav", "breadcrumb");
  breadcrumb.setAttribute("aria-label", "Breadcrumb");
  const ol = document.createElement("ol");
  ol.append(crumb("Home", "/"), crumb("Leagues", "/league/"), crumb(league.name, leagueHref), crumb(match.title));
  breadcrumb.append(ol);
  top.append(breadcrumb);

  // Match header
  const header = h("section", "match-header");
  header.setAttribute("aria-labelledby", "match-title");
  const headerInner = h("div", "container match-header__inner");
  const headerMain = h("div", "match-header__main");
  const meta = h("div", "match-header__meta");
  const leagueChip = linkEl("match-league-chip", leagueHref, "");
  const chipImg = document.createElement("img");
  chipImg.src = leagueLogo(match.leagueSlug);
  chipImg.alt = "";
  chipImg.width = 26;
  chipImg.height = 26;
  chipImg.loading = "lazy";
  chipImg.decoding = "async";
  leagueChip.append(chipImg, h("span", undefined, match.leagueName || league.name));
  const dot = h("span", "match-header__dot", "·");
  dot.setAttribute("aria-hidden", "true");
  meta.append(leagueChip, dot, h("span", undefined, dayLongET(match.startTime)));

  const title = h("h1", undefined, match.title);
  title.id = "match-title";
  const statusRow = h("div", "match-header__status");
  const pill = h("span", `status-pill status-pill--${status}`);
  pill.dataset.matchStatus = "";
  pill.dataset.start = String(match.startTime);
  pill.dataset.end = String(match.endTime);
  const pillDot = document.createElement("i");
  pillDot.setAttribute("aria-hidden", "true");
  const pillLabel = h("span", undefined, statusLabel);
  pillLabel.dataset.statusLabel = "";
  pill.append(pillDot, pillLabel);
  const statusText = h("span", "match-header__sub", statusSub);
  statusText.dataset.matchStatusSub = "";
  statusRow.append(pill, statusText);
  headerMain.append(meta, title, statusRow);

  const time = h("div", "match-header__time");
  time.setAttribute("aria-label", "Scheduled start time in Eastern Time");
  time.append(
    h("span", undefined, dayLabelET(match.startTime)),
    h("strong", undefined, timeWithZoneET(match.startTime)),
    h("span", undefined, dateShortET(match.startTime))
  );
  headerInner.append(headerMain, time);
  header.append(headerInner);

  // Main column
  const primary = h("div", "match-primary");
  const player = createPlayer(match, teamLogos, match.leagueName || league.name);
  primary.append(player);

  const help = h("section", "match-help");
  help.setAttribute("aria-labelledby", "watch-help-title");
  const helpCopy = h("div", "match-help__copy");
  const helpTitle = h("h2", undefined, "Stream not working? Need help?");
  helpTitle.id = "watch-help-title";
  helpCopy.append(
    helpTitle,
    h("p", undefined, "Try another server or reload the player. If it still fails, let us know in the community channels.")
  );
  const helpLinks = h("div", "match-help__links");
  const telegram = linkEl("btn btn--outline", SITE.community.telegram, "Telegram support");
  telegram.target = "_blank";
  telegram.rel = "noopener noreferrer";
  const discord = linkEl("btn btn--outline", SITE.community.discord, "Discord server");
  discord.target = "_blank";
  discord.rel = "noopener noreferrer";
  helpLinks.append(telegram, discord);
  help.append(helpCopy, helpLinks);
  primary.append(help);

  // Sidebar
  const side = h("aside", "match-side");
  side.setAttribute("aria-label", "Match links and information");
  const leagueCard = h("div", "side-card side-card--league");
  const leagueHead = h("div", "side-card__league");
  const leagueCardImg = document.createElement("img");
  leagueCardImg.src = leagueLogo(match.leagueSlug);
  leagueCardImg.alt = "";
  leagueCardImg.width = 44;
  leagueCardImg.height = 44;
  leagueCardImg.loading = "lazy";
  leagueCardImg.decoding = "async";
  const leagueCardCopy = h("div");
  leagueCardCopy.append(h("span", "side-card__eyebrow", "League page"), h("strong", undefined, league.name));
  leagueHead.append(leagueCardImg, leagueCardCopy);
  const leagueLink = linkEl("side-card__link", leagueHref, "");
  leagueLink.append(h("span", undefined, `Open ${league.name} schedule`), h("span", undefined, "→"));
  leagueCard.append(
    leagueHead,
    h("p", undefined, `See every ${league.name} event currently on the StreamEast schedule.`),
    leagueLink
  );

  const notice = h("div", "side-card");
  notice.append(
    h("p", "side-card__title", "Live fallback page"),
    h(
      "p",
      undefined,
      "This match was added or changed after the last page build, so you are watching it through the live fallback. Its permanent match page will be created automatically on the next update."
    )
  );
  const allLink = linkEl("side-card__link", "/schedule/", "");
  allLink.append(h("span", undefined, "View the full schedule"), h("span", undefined, "→"));
  notice.append(allLink);

  side.append(leagueCard, notice);

  const layout = h("div", "container match-layout");
  layout.append(primary, side);

  root.replaceChildren(top, header, layout);
  initPlayer(player);
  initMatchStatusTicker();
}

async function initWatchPage(): Promise<void> {
  const root = document.querySelector<HTMLElement>("[data-watch-root]");
  if (!root) return;
  const id = (new URLSearchParams(window.location.search).get("id") || "").trim();
  if (!id) {
    renderWatchMessage(root, "No match selected", "Open a match from the schedule to start watching.", [
      { label: "View schedule", href: "/schedule/", primary: true },
      { label: "Back to home", href: "/" }
    ]);
    return;
  }

  const [liveMatches, teamLogos, builtPaths] = await Promise.all([
    fetchLiveMatches().catch(() => [] as Match[]),
    fetchTeamLogos(),
    fetchBuiltMatchPaths()
  ]);

  let match = liveMatches.find((item) => item.id === id);
  if (!match) {
    const snapshot = await fetchSnapshotMatches();
    match = snapshot.find((item) => item.id === id);
  }

  if (!match) {
    renderWatchMessage(
      root,
      "Match not found",
      "This match is no longer listed in the live schedule, or the feed could not be reached. Browse the latest schedule for live and upcoming events.",
      [
        { label: "View schedule", href: "/schedule/", primary: true },
        { label: "Live now", href: "/live/" },
        { label: "Back to home", href: "/" }
      ]
    );
    return;
  }

  // If a later build has already created the permanent page, send the visitor there.
  const canonical = matchPath(match);
  if (builtPaths?.has(canonical)) {
    window.location.replace(canonical);
    return;
  }

  renderWatchPage(root, match, teamLogos);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => void initWatchPage(), { once: true });
} else {
  void initWatchPage();
}
