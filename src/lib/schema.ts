/**
 * JSON-LD builders. Every page emits one @graph with stable @id values so
 * Organization, WebSite, WebPage, BreadcrumbList, Person and SportsEvent
 * references resolve consistently across the site.
 */
import { absoluteUrl, LEGAL_LAST_UPDATED, SITE } from "./site";
import type { League } from "./leagues";
import type { Match } from "./normalize";
import { matchPath } from "./slug";

export type SchemaNode = Record<string, unknown>;

export const ORG_ID = `${SITE.url}/#organization`;
export const WEBSITE_ID = `${SITE.url}/#website`;
export const PERSON_ID = `${SITE.url}/about/#person`;

export function organizationNode(options: { includeFounder?: boolean } = {}): SchemaNode {
  const node: SchemaNode = {
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE.name,
    alternateName: "StreamEast V2",
    url: `${SITE.url}/`,
    logo: {
      "@type": "ImageObject",
      "@id": `${SITE.url}/#logo`,
      url: absoluteUrl(SITE.images.logo),
      contentUrl: absoluteUrl(SITE.images.logo),
      width: SITE.images.logoWidth,
      height: SITE.images.logoHeight,
      caption: "StreamEast"
    },
    image: { "@id": `${SITE.url}/#logo` },
    description:
      "StreamEast is a sports schedule and streaming guide covering NFL, NBA, NHL, MLB, college sports, soccer, combat sports, motorsport, golf and tennis.",
    email: SITE.email,
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: SITE.email,
        url: absoluteUrl("/contact/"),
        availableLanguage: ["English"]
      }
    ],
    sameAs: [SITE.community.telegram, SITE.community.discord]
  };
  if (options.includeFounder) node.founder = { "@id": PERSON_ID };
  return node;
}

export function websiteNode(): SchemaNode {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: `${SITE.url}/`,
    name: SITE.name,
    alternateName: "StreamEast V2",
    description: SITE.shortDescription,
    inLanguage: "en-US",
    publisher: { "@id": ORG_ID },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE.url}/search/?q={search_term_string}`
      },
      "query-input": "required name=search_term_string"
    }
  };
}

export function personNode(): SchemaNode {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: SITE.profile.name,
    url: `${SITE.url}/about/#profile`,
    mainEntityOfPage: `${SITE.url}/about/`,
    image: {
      "@type": "ImageObject",
      url: absoluteUrl(SITE.images.profile),
      width: SITE.images.profileWidth,
      height: SITE.images.profileHeight,
      caption: SITE.profile.imageAlt
    },
    jobTitle: SITE.profile.role,
    description: SITE.profile.shortBio,
    knowsAbout: SITE.profile.knowsAbout,
    worksFor: { "@id": ORG_ID },
    address: {
      "@type": "PostalAddress",
      addressCountry: "US"
    }
  };
}

export interface WebPageInput {
  type?: string;
  canonical: string;
  name: string;
  description: string;
  datePublished?: string;
  dateModified?: string;
  breadcrumb?: SchemaNode;
  mainEntity?: SchemaNode | SchemaNode[];
  about?: SchemaNode;
  primaryImage?: string;
  extra?: SchemaNode[];
}

export function webPageNode(input: WebPageInput): SchemaNode {
  const id = `${input.canonical}#webpage`;
  const node: SchemaNode = {
    "@type": input.type || "WebPage",
    "@id": id,
    url: input.canonical,
    name: input.name,
    description: input.description,
    isPartOf: { "@id": WEBSITE_ID },
    inLanguage: "en-US",
    ...(input.datePublished ? { datePublished: input.datePublished } : {}),
    dateModified: input.dateModified || LEGAL_LAST_UPDATED,
    primaryImageOfPage: {
      "@type": "ImageObject",
      url: absoluteUrl(input.primaryImage || SITE.images.og),
      width: SITE.images.ogWidth,
      height: SITE.images.ogHeight
    },
    publisher: { "@id": ORG_ID }
  };
  if (input.breadcrumb) node.breadcrumb = { "@id": input.breadcrumb["@id"] as string };
  if (input.mainEntity) node.mainEntity = input.mainEntity;
  if (input.about) node.about = input.about;
  return node;
}

export interface Crumb {
  name: string;
  href: string;
}

export function breadcrumbNode(crumbs: Crumb[], canonical: string): SchemaNode {
  return {
    "@type": "BreadcrumbList",
    "@id": `${canonical}#breadcrumb`,
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.href)
    }))
  };
}

export function itemListNode(items: { name: string; href: string }[], canonical: string, name = "Matches"): SchemaNode {
  return {
    "@type": "ItemList",
    "@id": `${canonical}#matches`,
    name,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: absoluteUrl(item.href)
    }))
  };
}

export function leagueItemList(matches: Match[], canonical: string, name: string): SchemaNode {
  return itemListNode(
    matches.map((match) => ({
      name: match.title,
      href: matchPath({ id: match.id, title: match.title, startTime: match.startTime })
    })),
    canonical,
    name
  );
}

export function sportsEventNode(match: Match, canonical: string): SchemaNode {
  const node: SchemaNode = {
    "@type": "SportsEvent",
    "@id": `${canonical}#event`,
    name: match.title,
    url: canonical,
    startDate: new Date(match.startTime).toISOString(),
    endDate: new Date(match.endTime).toISOString(),
    eventStatus: "https://schema.org/EventScheduled",
    description: `${match.title} in the ${match.leagueName || "sports"} schedule on StreamEast, with start time in Eastern Time and available stream sources.`,
    image: absoluteUrl(SITE.images.og),
    organizer: {
      "@type": "SportsOrganization",
      name: match.leagueName || "StreamEast schedule"
    }
  };
  if (match.teamA && match.teamB) {
    node.competitor = [
      { "@type": "SportsTeam", name: match.teamA },
      { "@type": "SportsTeam", name: match.teamB }
    ];
  }
  if (match.venue) {
    node.location = {
      "@type": "Place",
      name: match.venue
    };
  }
  return node;
}

export function graph(nodes: SchemaNode[]): { "@context": string; "@graph": SchemaNode[] } {
  return {
    "@context": "https://schema.org",
    "@graph": nodes.filter(Boolean)
  };
}

/** Common nodes reused by most pages: Organization + WebSite + optional breadcrumb. */
export function baseNodes(options: { breadcrumb?: SchemaNode; includeFounder?: boolean } = {}): SchemaNode[] {
  const nodes: SchemaNode[] = [organizationNode({ includeFounder: options.includeFounder }), websiteNode()];
  if (options.breadcrumb) nodes.push(options.breadcrumb);
  return nodes;
}

export function leagueCrumb(league: Pick<League, "slug" | "navLabel" | "name">): Crumb {
  return { name: league.name === "Other Sports" ? "Other Sports" : league.navLabel, href: `/league/${league.slug}/` };
}
