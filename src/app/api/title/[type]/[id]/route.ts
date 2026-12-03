import type { NextRequest } from "next/server";
import { badRequest, parseId, parseMediaType, respond } from "@/lib/api-params";
import { catalogSource, getTitle } from "@/lib/catalog";
import { normalizeRegion } from "@/lib/regions";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/title/[type]/[id]">) {
  const { type, id } = await ctx.params;
  const mediaType = parseMediaType(type);
  const tmdbId = parseId(id);
  if (!mediaType || tmdbId === null) return badRequest("Unknown title.");

  const region = normalizeRegion(request.nextUrl.searchParams.get("region"));
  return respond(async () => {
    const title = await getTitle(mediaType, tmdbId, region);
    return { source: catalogSource(), title };
  });
}
