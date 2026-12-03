import type { MediaType } from "./types";

/** Parsing helpers shared by the API routes. */

export const parseMediaType = (value: string | null): MediaType | null =>
  value === "movie" || value === "tv" ? value : null;

export function parseId(value: string | null): number | null {
  if (!value || !/^\d{1,9}$/.test(value)) return null;
  return Number(value);
}

export function parseIdList(value: string | null, max = 50): number[] {
  if (!value) return [];
  return value
    .split(",")
    .flatMap((part) => parseId(part) ?? [])
    .slice(0, max);
}

export const badRequest = (message: string) => Response.json({ error: message }, { status: 400 });

/** Runs a catalogue lookup and turns an upstream failure into a 502. */
export async function respond<T>(load: () => Promise<T>): Promise<Response> {
  try {
    return Response.json(await load());
  } catch (error) {
    console.error(error);
    return Response.json({ error: "The movie catalogue is unavailable right now." }, { status: 502 });
  }
}
