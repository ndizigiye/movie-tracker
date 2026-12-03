"use client";

import Link from "next/link";
import type { WatchlistItem } from "@/lib/types";
import { useApp } from "./AppProvider";
import { CheckIcon, CloseIcon, StarIcon, UndoIcon } from "./Icons";
import { Poster } from "./Poster";
import { ProviderChip } from "./ProviderChip";

const iconButtonShape = "grid h-9 w-9 place-items-center rounded-md border transition-colors";
const iconButton = `${iconButtonShape} border-line text-muted hover:border-muted hover:text-ink`;
const iconButtonOn = `${iconButtonShape} border-accent/50 text-accent`;

/**
 * One watchlist entry. `streamingOn` is the services carrying the title in the
 * user's region, or undefined when that is not known (yet).
 */
export function WatchRow({
  item,
  streamingOn,
}: {
  item: WatchlistItem;
  streamingOn: number[] | undefined;
}) {
  const { profile, providerById, updateItem, removeItem } = useApp();
  const href = `/title/${item.mediaType}/${item.tmdbId}`;
  const watched = item.status === "watched";

  const mine = (streamingOn ?? []).filter((id) => profile.providerIds.includes(id));
  const others = (streamingOn ?? []).filter((id) => !profile.providerIds.includes(id));
  const chips = [...mine, ...others].flatMap((id) => providerById.get(id) ?? []).slice(0, 4);

  return (
    <li className="flex items-center gap-4 rounded-xl border border-line bg-surface p-3">
      <Link href={href} className="w-14 shrink-0 text-[9px]" tabIndex={-1} aria-hidden>
        <Poster title={item.title} posterPath={item.posterPath} size="w185" />
      </Link>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div>
          <Link href={href} className="font-medium hover:underline">
            {item.title}
          </Link>
          <p className="text-xs text-muted">
            {[item.year, item.mediaType === "movie" ? "Movie" : "Series"].filter(Boolean).join(" · ")}
          </p>
        </div>
        {!watched && (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((provider) => (
              <ProviderChip
                key={provider.id}
                provider={provider}
                mine={profile.providerIds.includes(provider.id)}
              />
            ))}
            {streamingOn && chips.length === 0 && (
              <span className="text-xs text-muted">Not available to stream right now</span>
            )}
          </div>
        )}
      </div>

      <div className="flex shrink-0 gap-1.5">
        {!watched && (
          <button
            onClick={() => updateItem(item.mediaType, item.tmdbId, { favourite: !item.favourite })}
            aria-pressed={item.favourite}
            aria-label={`Favourite ${item.title}`}
            title={item.favourite ? "Remove from favourites" : "Mark as favourite"}
            className={item.favourite ? iconButtonOn : iconButton}
          >
            <StarIcon filled={item.favourite} />
          </button>
        )}
        <button
          onClick={() =>
            updateItem(item.mediaType, item.tmdbId, { status: watched ? "to_watch" : "watched" })
          }
          aria-label={watched ? `Move ${item.title} back to the list` : `Mark ${item.title} as watched`}
          title={watched ? "Move back to the list" : "Mark as watched"}
          className={iconButton}
        >
          {watched ? <UndoIcon /> : <CheckIcon />}
        </button>
        <button
          onClick={() => removeItem(item.mediaType, item.tmdbId)}
          aria-label={`Remove ${item.title}`}
          title="Remove"
          className={iconButton}
        >
          <CloseIcon />
        </button>
      </div>
    </li>
  );
}
