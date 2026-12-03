export type MediaType = "movie" | "tv";

/** Where catalogue data comes from: the built-in demo set or the live TMDB API. */
export type CatalogSource = "sample" | "tmdb";

export interface Provider {
  id: number;
  name: string;
  /** TMDB logo path; null for the demo catalogue, which draws a coloured chip instead. */
  logoPath: string | null;
  color?: string;
}

export interface TitleSummary {
  id: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  posterPath: string | null;
  overview: string;
  rating: number | null;
  /** Services where the title can be streamed in the requested region. */
  providerIds: number[];
}

export interface Trailer {
  /** YouTube video id. */
  key: string;
  name: string;
}

export interface TitleDetails extends TitleSummary {
  backdropPath: string | null;
  tagline: string | null;
  genres: string[];
  runtimeMinutes: number | null;
  seasons: number | null;
  offers: { stream: Provider[]; rent: Provider[]; buy: Provider[] };
  /** Page listing every way to watch the title in the region. */
  watchLink: string | null;
  /** Trailers on YouTube, best first; empty when none are known. */
  trailers: Trailer[];
}

export type WatchStatus = "to_watch" | "watched";

export interface WatchlistItem {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  posterPath: string | null;
  status: WatchStatus;
  favourite: boolean;
  addedAt: string;
  watchedAt: string | null;
}

export interface Profile {
  region: string;
  providerIds: number[];
}

export const titleKey = (mediaType: MediaType, id: number) => `${mediaType}:${id}`;
