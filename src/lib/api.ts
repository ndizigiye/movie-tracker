import type { CatalogSource, MediaType, Provider, TitleDetails, TitleSummary } from "./types";

/** Browser-side calls to this app's own catalogue API. */

async function get<T>(path: string, params: Record<string, string>): Promise<T> {
  const res = await fetch(`${path}?${new URLSearchParams(params)}`);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Something went wrong loading the catalogue.");
  return body as T;
}

export const fetchProviders = (region: string) =>
  get<{ source: CatalogSource; providers: Provider[] }>("/api/providers", { region });

export const fetchSearch = (q: string, region: string) =>
  get<{ results: TitleSummary[] }>("/api/search", { q, region });

export const fetchDiscover = (providerIds: number[], type: MediaType | "all", region: string) =>
  get<{ results: TitleSummary[] }>("/api/discover", {
    providers: providerIds.join(","),
    type,
    region,
  });

export const fetchTitle = (mediaType: MediaType, id: number, region: string) =>
  get<{ title: TitleDetails | null }>(`/api/title/${mediaType}/${id}`, { region });

/** Streamable provider ids per "movie:123" / "tv:456" key; unknown titles are absent. */
export async function fetchAvailability(
  keys: string[],
  region: string,
): Promise<Record<string, number[]>> {
  // The endpoint caps how many titles one request may carry.
  const chunks: string[][] = [];
  for (let i = 0; i < keys.length; i += 150) chunks.push(keys.slice(i, i + 150));
  const parts = await Promise.all(
    chunks.map((chunk) =>
      get<{ availability: Record<string, number[]> }>("/api/availability", {
        items: chunk.join(","),
        region,
      }),
    ),
  );
  return Object.assign({}, ...parts.map((part) => part.availability));
}

export const posterUrl = (path: string, size: "w185" | "w342" | "w500" = "w342") =>
  `https://image.tmdb.org/t/p/${size}${path}`;

export const backdropUrl = (path: string) => `https://image.tmdb.org/t/p/w1280${path}`;

export const logoUrl = (path: string) => `https://image.tmdb.org/t/p/w92${path}`;

/** Still frame for a YouTube video; this size exists for every video. */
export const trailerThumbUrl = (key: string) => `https://i.ytimg.com/vi/${key}/hqdefault.jpg`;

/** Player on YouTube's no-cookie domain, which sets no cookies until playback starts. */
export const trailerEmbedUrl = (key: string) =>
  `https://www.youtube-nocookie.com/embed/${key}?autoplay=1&rel=0`;

export const trailerWatchUrl = (key: string) => `https://www.youtube.com/watch?v=${key}`;
