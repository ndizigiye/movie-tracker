"use client";

import Link from "next/link";
import type { TitleSummary } from "@/lib/types";
import { useApp } from "./AppProvider";
import { CheckIcon, PlusIcon } from "./Icons";
import { Poster } from "./Poster";
import { ProviderChip } from "./ProviderChip";

export function TitleCard({ title }: { title: TitleSummary }) {
  const { profile, providerById, findItem, addItem, removeItem } = useApp();
  const item = findItem(title.mediaType, title.id);
  const href = `/title/${title.mediaType}/${title.id}`;

  const mine = title.providerIds.filter((id) => profile.providerIds.includes(id));
  const shown = (mine.length ? mine : title.providerIds)
    .flatMap((id) => providerById.get(id) ?? [])
    .slice(0, 2);

  return (
    <li className="group relative space-y-2">
      <Link href={href} className="block text-sm">
        <Poster
          title={title.title}
          posterPath={title.posterPath}
          className="ring-1 ring-line transition group-hover:ring-muted"
        />
      </Link>

      <button
        onClick={() => (item ? removeItem(title.mediaType, title.id) : addItem(title))}
        aria-pressed={Boolean(item)}
        aria-label={item ? `Remove ${title.title} from your list` : `Add ${title.title} to your list`}
        title={item ? "On your list (click to remove)" : "Add to your list"}
        className={`absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full shadow-lg transition-colors ${
          item
            ? "bg-accent text-accent-ink"
            : "bg-bg/80 text-ink ring-1 ring-line backdrop-blur hover:bg-accent hover:text-accent-ink"
        }`}
      >
        {item ? <CheckIcon /> : <PlusIcon />}
      </button>

      <div className="space-y-1.5">
        <div>
          <Link href={href} className="line-clamp-2 text-sm font-medium leading-snug hover:underline">
            {title.title}
          </Link>
          <p className="text-xs text-muted">
            {[
              title.year,
              title.mediaType === "movie" ? "Movie" : "Series",
              title.rating ? `★ ${title.rating.toFixed(1)}` : null,
              item?.status === "watched" ? "Watched" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {shown.map((provider) => (
            <ProviderChip key={provider.id} provider={provider} mine={mine.includes(provider.id)} />
          ))}
          {title.providerIds.length === 0 && (
            <span className="text-xs text-muted">Not streaming</span>
          )}
        </div>
      </div>
    </li>
  );
}
