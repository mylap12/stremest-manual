/**
 * Central site identity. Domain and contact email come from generated settings
 * (source of truth: site.settings.yml, synced by scripts/prepare-settings.mjs).
 */
import generatedSettings from "../generated/site.json";

export const SITE_FLAGS = generatedSettings.flags as {
  popunder: boolean;
  histats: boolean;
  customScripts: boolean;
  hasThirdPartyScripts: boolean;
};

export const SITE = {
  name: "StreamEast",
  legalName: "StreamEast",
  url: generatedSettings.origin,
  host: generatedSettings.host,
  locale: "en_US",
  language: "en",
  themeColor: "#C8102E",
  tagline: "Live sports schedules, match pages and stream sources in one fast place.",
  shortDescription:
    "StreamEast lists live and upcoming sports schedules, match pages and available stream sources for NFL, NBA, MLB, NHL, UFC & MMA, Soccer and more.",
  email: generatedSettings.email,
  homepage: {
    title: generatedSettings.homepage.title,
    metaDescription: generatedSettings.homepage.metaDescription,
    publishedTime: generatedSettings.homepage.publishedTime,
    modifiedTime: generatedSettings.homepage.modifiedTime,
    updatedTime: generatedSettings.homepage.updatedTime
  },
  community: {
    telegram: "https://t.me/Sports_Streams247",
    discord: "https://discord.gg/qMa9vEshk"
  },
  images: {
    og: "/images/og-default.jpg",
    ogWidth: 1200,
    ogHeight: 600,
    logo: "/images/streameast-logo.png",
    logoWidth: 512,
    logoHeight: 512,
    mark: "/images/streameast-mark.webp",
    profile: "/images/camron-pfannerstill.webp",
    profileWidth: 800,
    profileHeight: 800
  },
  profile: {
    name: "Camron Pfannerstill",
    role: "Founder & Editor",
    location: "United States",
    imageAlt: "Portrait of Camron Pfannerstill, founder and editor of StreamEast",
    shortBio:
      "Camron Pfannerstill is the founder and editor of StreamEast, covering web development, online entertainment and sports streaming.",
    knowsAbout: [
      "Web development",
      "Online entertainment",
      "Sports streaming",
      "Sports schedules",
      "Digital publishing"
    ]
  },
  social: {
    telegram: "https://t.me/Sports_Streams247",
    discord: "https://discord.gg/qMa9vEshk"
  }
} as const;

export const API = {
  primaryOrigin: "https://reedstreams.pk",
  fallbackOrigin: "https://reedstreams.st",
  matchesPath: "/api/matches/all",
  streamPath: "/api/stream"
} as const;

/** Build an absolute URL on the canonical origin. */
export function absoluteUrl(pathOrUrl = "/"): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const path = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${SITE.url}${path}`;
}

/** Canonical URL for a route. Every indexable route uses a trailing slash. */
export function canonicalUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  let clean = path.startsWith("/") ? path : `/${path}`;
  const [pathname, suffix = ""] = clean.split(/(?=[?#])/u);
  if (!pathname.endsWith("/") && !/\.[a-z0-9]{2,8}$/i.test(pathname)) clean = `${pathname}/${suffix}`;
  return absoluteUrl(clean);
}

export const LEGAL_LAST_UPDATED = "2026-12-29";
