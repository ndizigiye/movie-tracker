"use client";

import { useState } from "react";
import { trailerEmbedUrl, trailerThumbUrl, trailerWatchUrl } from "@/lib/api";
import type { Trailer } from "@/lib/types";
import { PlayIcon } from "./Icons";

/**
 * The title's trailers. Nothing is loaded from YouTube's player until the
 * visitor presses play: the page shows a still frame, and the player replaces
 * it on demand.
 */
export function Trailers({ title, trailers }: { title: string; trailers: Trailer[] }) {
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);

  const trailer = trailers[selected];
  if (!trailer) return null;

  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{trailers.length > 1 ? "Trailers" : "Trailer"}</h2>

      <div className="max-w-3xl space-y-3">
        <div className="relative aspect-video overflow-hidden rounded-xl border border-line bg-black">
          {playing ? (
            <iframe
              // A new key per trailer, so switching replaces the player instead of navigating inside it.
              key={trailer.key}
              src={trailerEmbedUrl(trailer.key)}
              title={`${trailer.name} – ${title}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              // YouTube refuses to play embeds that arrive without a referrer.
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <button
              onClick={() => setPlaying(true)}
              aria-label={`Play trailer: ${trailer.name}`}
              className="group absolute inset-0 h-full w-full"
            >
              <img
                src={trailerThumbUrl(trailer.key)}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-100"
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-ink shadow-2xl transition-transform group-hover:scale-105">
                  <PlayIcon size={28} />
                </span>
              </span>
            </button>
          )}
        </div>

        {trailers.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {trailers.map((t, index) => (
              <button
                key={t.key}
                onClick={() => {
                  setSelected(index);
                  setPlaying(true);
                }}
                aria-pressed={index === selected}
                className={`inline-flex max-w-full items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors ${
                  index === selected ? "border-accent/50 text-accent" : "border-line hover:border-muted"
                }`}
              >
                <PlayIcon size={14} />
                <span className="truncate">{t.name}</span>
              </button>
            ))}
          </div>
        )}

        <a
          href={trailerWatchUrl(trailer.key)}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-sm text-accent hover:underline"
        >
          Watch on YouTube →
        </a>
      </div>
    </section>
  );
}
