import type { APIRoute } from "astro";
import { getMatchesData } from "../../lib/data.server";
import { matchPath } from "../../lib/slug";

/**
 * Manifest of match pages that exist as static files in this deployment.
 * The browser schedule refresh uses it to send newly discovered matches to the
 * live fallback player instead of linking to a page that has not been built yet.
 */
export const GET: APIRoute = async () => {
  const { matches, fetchedAt } = await getMatchesData();
  const paths = [...new Set(matches.map((match) => matchPath(match)))];
  return new Response(JSON.stringify({ generatedAt: fetchedAt, paths }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
};
