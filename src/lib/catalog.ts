import {
  SAMPLE_PROVIDERS,
  sampleDiscover,
  sampleProviderIds,
  sampleSearch,
  sampleTitle,
} from "./sample-data";
import { tmdbDiscover, tmdbProviderIds, tmdbProviders, tmdbSearch, tmdbTitle } from "./tmdb";
import type { CatalogSource, MediaType, Provider, TitleDetails, TitleSummary } from "./types";
import { titleKey } from "./types";

/**
 * The catalogue the API routes read from: live TMDB data when TMDB_API_KEY is
 * set, the built-in demo catalogue otherwise.
 */

export const catalogSource = (): CatalogSource => (process.env.TMDB_API_KEY ? "tmdb" : "sample");

const live = () => catalogSource() === "tmdb";

export async function listProviders(region: string): Promise<Provider[]> {
  return live() ? tmdbProviders(region) : SAMPLE_PROVIDERS;
}

export async function searchTitles(query: string, region: string): Promise<TitleSummary[]> {
  if (!query.trim()) return [];
  return live() ? tmdbSearch(query.trim(), region) : sampleSearch(query);
}

export async function discoverTitles(
  providerIds: number[],
  type: MediaType | "all",
  region: string,
): Promise<TitleSummary[]> {
  // Sort so the same set of services always hits the same cache entry.
  const ids = [...new Set(providerIds)].sort((a, b) => a - b);
  return live() ? tmdbDiscover(ids, type, region) : sampleDiscover(ids, type);
}

export async function getTitle(mediaType: MediaType, id: number, region: string): Promise<TitleDetails | null> {
  return live() ? tmdbTitle(mediaType, id, region) : sampleTitle(mediaType, id);
}

/**
 * Streamable provider ids per title, keyed by "movie:123" / "tv:456".
 * A title whose lookup failed is left out, so callers can tell "unknown"
 * (no entry) from "not streaming anywhere" (empty list).
 */
export async function getAvailability(
  titles: { mediaType: MediaType; id: number }[],
  region: string,
): Promise<Record<string, number[]>> {
  const entries = await Promise.all(
    titles.map(async ({ mediaType, id }) => {
      const ids = live()
        ? await tmdbProviderIds(mediaType, id, region).catch(() => null)
        : sampleProviderIds(mediaType, id);
      return ids ? ([titleKey(mediaType, id), ids] as const) : null;
    }),
  );
  return Object.fromEntries(entries.filter((e) => e !== null));
}
