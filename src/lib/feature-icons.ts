/**
 * Inline SVG icons for the homepage "StreamEast V2 Features" cards.
 * They are decorative (aria-hidden) and inherit currentColor from the icon badge.
 */

function icon(paths: string): string {
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
}

export const FEATURE_ICONS: Record<string, string> = {
  "category based sports schedule": icon(
    '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>'
  ),
  "live and upcoming category selection": icon(
    '<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.4"/><circle cx="9" cy="17" r="2.4"/>'
  ),
  "instant access": icon('<path d="M13 2 4.5 13.5H11l-1 8.5 9-12h-6.5L13 2Z"/>'),
  "search feature": icon('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 5 5"/>'),
  "live countdown": icon(
    '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.6 2M9.5 2.5h5M12 2.5V5M18.7 6.3l1.6-1.6"/>'
  ),
  "top leagues & sports": icon(
    '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5v1.5A3.5 3.5 0 0 0 8 11M16 6h3v1.5A3.5 3.5 0 0 1 16 11M12 13v4M8 20h8M9 17h6v3H9z"/>'
  ),
  "realtime update": icon(
    '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 21v-5h-5"/>'
  ),
  "high definition (hd) stream links": icon(
    '<rect x="2.5" y="4" width="19" height="13" rx="2.2"/><path d="M8.5 21h7M12 17v4"/><path d="M10 8.3 14.6 11 10 13.7V8.3Z" fill="currentColor" stroke="none"/>'
  ),
  "backup sources": icon(
    '<path d="M12 3 3 7.5 12 12l9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>'
  ),
  "less annoying ads": icon(
    '<path d="M12 3 5.5 5.8v5.4c0 4.3 2.7 7.9 6.5 9.8 3.8-1.9 6.5-5.5 6.5-9.8V5.8L12 3Z"/><path d="m8.8 12.2 2.2 2.2 4.3-4.5"/>'
  ),
  "any device supported": icon(
    '<rect x="2.5" y="4.5" width="13" height="9.5" rx="1.6"/><path d="M6 18h5.5M8.75 14v4"/><rect x="16.5" y="8" width="5" height="11" rx="1.3"/><path d="M18.5 16.8h1"/>'
  )
};

const FALLBACK_ICON = icon('<path d="m12 3 2.1 5.4L19.5 10l-5.4 1.6L12 17l-2.1-5.4L4.5 10l5.4-1.6L12 3Z"/>');

export function featureIcon(title: string): string {
  const key = title
    .toLowerCase()
    .replace(/:\s*$/u, "")
    .trim();
  return FEATURE_ICONS[key] ?? FALLBACK_ICON;
}
