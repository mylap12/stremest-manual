import type { APIRoute } from "astro";
import { getMatchesData } from "../../lib/data.server";

/** Static snapshot of the normalized schedule used by tooling and fallbacks. */
export const GET: APIRoute = async () => {
  const { matches, fetchedAt, source } = await getMatchesData();
  return new Response(JSON.stringify({ generatedAt: fetchedAt, source, count: matches.length, matches }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=120"
    }
  });
};
