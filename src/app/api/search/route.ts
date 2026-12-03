import type { NextRequest } from "next/server";
import { respond } from "@/lib/api-params";
import { catalogSource, searchTitles } from "@/lib/catalog";
import { normalizeRegion } from "@/lib/regions";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const region = normalizeRegion(params.get("region"));
  const query = (params.get("q") ?? "").slice(0, 100);
  return respond(async () => ({
    source: catalogSource(),
    results: await searchTitles(query, region),
  }));
}
