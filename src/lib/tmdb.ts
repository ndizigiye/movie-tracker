import { cacheLife } from "next/cache";
import type { MediaType, Provider, TitleDetails, TitleSummary, Trailer } from "./types";

/**
 * Server-only TMDB client. Streaming availability comes from TMDB's
 * watch-provider endpoints, which are supplied by JustWatch.
 */

const BASE = "https://api.themoviedb.org/3";
const LANGUAGE = "en-US";

async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw new Error("TMDB_API_KEY is not set");

  const url = new URL(BASE + path);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);

  // TMDB issues two credentials: a short v3 API key (query parameter) and a
  // long v4 read access token (JWT, sent as a bearer token). Accept either.
  const headers: Record<string, string> = { accept: "application/json" };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  else url.searchParams.set("api_key", key);

  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`TMDB responded ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

interface TmdbProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priority?: number;
}

interface TmdbRegionOffers {
  link?: string;
  flatrate?: TmdbProvider[];
  free?: TmdbProvider[];
  ads?: TmdbProvider[];
  rent?: TmdbProvider[];
  buy?: TmdbProvider[];
}

interface TmdbListItem {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  overview?: string;
  vote_average?: number;
  vote_count?: number;
}

interface TmdbVideo {
  key: string;
  name: string;
  site: string;
  type: string;
  official?: boolean;
  published_at?: string;
}

interface TmdbDetails extends TmdbListItem {
  backdrop_path?: string | null;
  tagline?: string;
  genres?: { name: string }[];
  runtime?: number | null;
  number_of_seasons?: number;
  "watch/providers"?: { results?: Record<string, TmdbRegionOffers> };
  videos?: { results?: TmdbVideo[] };
}

const toProvider = (p: TmdbProvider): Provider => ({
  id: p.provider_id,
  name: p.provider_name,
  logoPath: p.logo_path,
});

function uniqueProviders(...lists: (TmdbProvider[] | undefined)[]): Provider[] {
  const seen = new Map<number, Provider>();
  for (const p of lists.flatMap((l) => l ?? [])) {
    if (!seen.has(p.provider_id)) seen.set(p.provider_id, toProvider(p));
  }
  return [...seen.values()];
}

/** Included with a subscription, free, or free with ads: anything not paid per title. */
const streamable = (offers: TmdbRegionOffers | undefined) =>
  uniqueProviders(offers?.flatrate, offers?.free, offers?.ads);

const MAX_TRAILERS = 4;

/**
 * The title's YouTube trailers, or its teasers when it has no full trailer.
 * Official uploads come first, then oldest first: that puts a film's main
 * trailer ahead of its later cuts, and a series' first season ahead of
 * trailers that give away later ones.
 */
function pickTrailers(videos: TmdbVideo[] | undefined): Trailer[] {
  // The key ends up in an embed URL, so only accept the shape of a YouTube id.
  const playable = (videos ?? []).filter((v) => v.site === "YouTube" && /^[\w-]{6,20}$/.test(v.key));
  const ofType = (type: string) => playable.filter((v) => v.type === type);
  const chosen = ofType("Trailer").length ? ofType("Trailer") : ofType("Teaser");
  return chosen
    .sort(
      (a, b) =>
        Number(b.official ?? false) - Number(a.official ?? false) ||
        (a.published_at ?? "").localeCompare(b.published_at ?? ""),
    )
    .slice(0, MAX_TRAILERS)
    .map((v) => ({ key: v.key, name: v.name || "Trailer" }));
}

function toSummary(item: TmdbListItem, mediaType: MediaType, providerIds: number[]): TitleSummary {
  const date = mediaType === "movie" ? item.release_date : item.first_air_date;
  const year = date ? Number(date.slice(0, 4)) : NaN;
  return {
    id: item.id,
    mediaType,
    title: (mediaType === "movie" ? item.title : item.name) ?? "Untitled",
    year: Number.isFinite(year) ? year : null,
    posterPath: item.poster_path ?? null,
    overview: item.overview ?? "",
    rating: item.vote_count ? Math.round((item.vote_average ?? 0) * 10) / 10 : null,
    providerIds,
  };
}

export async function tmdbProviderIds(mediaType: MediaType, id: number, region: string): Promise<number[]> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<{ results?: Record<string, TmdbRegionOffers> }>(
    `/${mediaType}/${id}/watch/providers`,
  );
  return streamable(data.results?.[region]).map((p) => p.id);
}

async function withProviders(
  items: { item: TmdbListItem; mediaType: MediaType }[],
  region: string,
): Promise<TitleSummary[]> {
  return Promise.all(
    items.map(async ({ item, mediaType }) => {
      // A failed lookup for one title should not empty the whole list.
      const providerIds = await tmdbProviderIds(mediaType, item.id, region).catch(() => []);
      return toSummary(item, mediaType, providerIds);
    }),
  );
}

export async function tmdbProviders(region: string): Promise<Provider[]> {
  "use cache";
  cacheLife("days");
  const [movies, shows] = await Promise.all(
    (["movie", "tv"] as const).map((type) =>
      tmdb<{ results: TmdbProvider[] }>(`/watch/providers/${type}`, {
        watch_region: region,
        language: LANGUAGE,
      }),
    ),
  );
  const all = [...movies.results, ...shows.results].sort(
    (a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999),
  );
  return uniqueProviders(all);
}

export async function tmdbSearch(query: string, region: string): Promise<TitleSummary[]> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<{ results: TmdbListItem[] }>("/search/multi", {
    query,
    language: LANGUAGE,
    include_adult: "false",
  });
  const titles = data.results.flatMap((item) =>
    item.media_type === "movie" || item.media_type === "tv"
      ? [{ item, mediaType: item.media_type as MediaType }]
      : [],
  );
  return withProviders(titles, region);
}

export async function tmdbDiscover(
  providerIds: number[],
  type: MediaType | "all",
  region: string,
): Promise<TitleSummary[]> {
  "use cache";
  cacheLife("hours");
  const types: MediaType[] = type === "all" ? ["movie", "tv"] : [type];
  const lists = await Promise.all(
    types.map(async (mediaType) => {
      const params: Record<string, string> = {
        language: LANGUAGE,
        include_adult: "false",
        sort_by: "popularity.desc",
        watch_region: region,
        with_watch_monetization_types: "flatrate|free|ads",
      };
      if (providerIds.length) params.with_watch_providers = providerIds.join("|");
      const data = await tmdb<{ results: TmdbListItem[] }>(`/discover/${mediaType}`, params);
      return data.results.map((item) => ({ item, mediaType }));
    }),
  );
  // Interleave movies and series so neither kind pushes the other off the page.
  const merged: { item: TmdbListItem; mediaType: MediaType }[] = [];
  for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) {
    for (const list of lists) if (list[i]) merged.push(list[i]);
  }
  return withProviders(merged.slice(0, 40), region);
}

export async function tmdbTitle(mediaType: MediaType, id: number, region: string): Promise<TitleDetails | null> {
  "use cache";
  cacheLife("hours");
  let data: TmdbDetails;
  try {
    data = await tmdb<TmdbDetails>(`/${mediaType}/${id}`, {
      language: LANGUAGE,
      append_to_response: "watch/providers,videos",
      // Videos without a language are usually dialogue-free teasers; keep them.
      include_video_language: "en,null",
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes(" 404 ")) return null;
    throw error;
  }
  const offers = data["watch/providers"]?.results?.[region];
  const stream = streamable(offers);
  return {
    ...toSummary(data, mediaType, stream.map((p) => p.id)),
    backdropPath: data.backdrop_path ?? null,
    tagline: data.tagline || null,
    genres: (data.genres ?? []).map((g) => g.name),
    runtimeMinutes: mediaType === "movie" ? (data.runtime ?? null) : null,
    seasons: mediaType === "tv" ? (data.number_of_seasons ?? null) : null,
    offers: { stream, rent: uniqueProviders(offers?.rent), buy: uniqueProviders(offers?.buy) },
    watchLink: offers?.link ?? null,
    trailers: pickTrailers(data.videos?.results),
  };
}
