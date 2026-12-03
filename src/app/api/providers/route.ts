import type { NextRequest } from "next/server";
import { respond } from "@/lib/api-params";
import { catalogSource, listProviders } from "@/lib/catalog";
import { normalizeRegion } from "@/lib/regions";

export async function GET(request: NextRequest) {
  const region = normalizeRegion(request.nextUrl.searchParams.get("region"));
  return respond(async () => ({
    source: catalogSource(),
    providers: await listProviders(region),
  }));
}
