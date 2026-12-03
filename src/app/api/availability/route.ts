import type { NextRequest } from "next/server";
import { badRequest, parseId, parseMediaType, respond } from "@/lib/api-params";
import { catalogSource, getAvailability } from "@/lib/catalog";
import { normalizeRegion } from "@/lib/regions";

const MAX_TITLES = 200;

/** GET /api/availability?items=movie:27205,tv:1396&region=NL */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const region = normalizeRegion(params.get("region"));
  const raw = (params.get("items") ?? "").split(",").filter(Boolean);
  if (raw.length > MAX_TITLES) return badRequest(`At most ${MAX_TITLES} titles per request.`);

  const titles = raw.flatMap((entry) => {
    const [type, id] = entry.split(":");
    const mediaType = parseMediaType(type);
    const tmdbId = parseId(id ?? null);
    return mediaType && tmdbId !== null ? [{ mediaType, id: tmdbId }] : [];
  });

  return respond(async () => ({
    source: catalogSource(),
    availability: await getAvailability(titles, region),
  }));
}
