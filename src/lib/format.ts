/** Browser-safe date, status and escaping helpers. All schedule times display in ET. */

export const ET_TZ = "America/New_York";
export const DAY_MS = 24 * 60 * 60 * 1000;

export type MatchStatus = "live" | "upcoming" | "finished";

const timeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: ET_TZ,
  hour: "numeric",
  minute: "2-digit"
});
const dayShortFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: ET_TZ,
  weekday: "short",
  month: "short",
  day: "numeric"
});
const dayLongFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: ET_TZ,
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric"
});
const dateShortFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: ET_TZ,
  month: "short",
  day: "numeric",
  year: "numeric"
});

const etDayFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: ET_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function etDayKey(timestamp: number): string {
  const parts = etDayFmt.formatToParts(new Date(timestamp));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function timeET(timestamp: number): string {
  return timeFmt.format(new Date(timestamp));
}

export function timeWithZoneET(timestamp: number): string {
  return `${timeET(timestamp)} ET`;
}

export function dayShortET(timestamp: number): string {
  return dayShortFmt.format(new Date(timestamp));
}

export function dayLongET(timestamp: number): string {
  return dayLongFmt.format(new Date(timestamp));
}

export function dateShortET(timestamp: number): string {
  return dateShortFmt.format(new Date(timestamp));
}

export function dayLabelET(timestamp: number, now = Date.now()): string {
  const target = etDayKey(timestamp);
  if (target === etDayKey(now)) return "Today";
  if (target === etDayKey(now + DAY_MS)) return "Tomorrow";
  if (target === etDayKey(now - DAY_MS)) return "Yesterday";
  return dayShortET(timestamp);
}

export function matchStatus(
  match: { startTime: number; endTime: number },
  now = Date.now()
): MatchStatus {
  if (now >= match.endTime) return "finished";
  if (now >= match.startTime) return "live";
  return "upcoming";
}

export function statusLabel(status: MatchStatus): string {
  if (status === "live") return "LIVE";
  if (status === "finished") return "FINAL";
  return "UPCOMING";
}

export interface CountdownParts {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  text: string;
}

export function countdown(targetTimestamp: number, now = Date.now()): CountdownParts {
  const totalMs = Math.max(0, targetTimestamp - now);
  const totalSeconds = Math.floor(totalMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (days > 0 || hours > 0) parts.push(`${hours}h`);
  if (days > 0 || hours > 0 || minutes > 0) parts.push(`${minutes}m`);
  parts.push(`${pad2(seconds)}s`);
  return { totalMs, days, hours, minutes, seconds, text: parts.join(" ") };
}

/** Escape text for safe interpolation into HTML. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;")
    .replace(/'/gu, "&#39;");
}

/** Escape text for an HTML attribute or JSON embedded in HTML. */
export function escapeAttr(value: unknown): string {
  return escapeHtml(value).replace(/`/gu, "&#96;");
}

/** Make a URL safe for an iframe src / link (https only). */
export function safeHttpsUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/u)
    .filter(Boolean);
  if (!words.length) return "VS";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}
