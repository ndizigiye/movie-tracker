import type { NextRequest } from "next/server";
import { parseIdList, parseMediaType, respond } from "@/lib/api-params";
import { catalogSource, discoverTitles } from "@/lib/catalog";
import { normalizeRegion } from "@/lib/regions";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const region = normalizeRegion(params.get("region"));
  const providerIds = parseIdList(params.get("providers"));
  const type = parseMediaType(params.get("type")) ?? "all";
  return respond(async () => ({
    source: catalogSource(),
    results: await discoverTitles(providerIds, type, region),
  }));
}
