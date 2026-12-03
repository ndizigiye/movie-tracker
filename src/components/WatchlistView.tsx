"use client";

import Link from "next/link";
import { useState } from "react";
import { fetchAvailability } from "@/lib/api";
import { regionName } from "@/lib/regions";
import type { WatchlistItem } from "@/lib/types";
import { titleKey } from "@/lib/types";
import { useLoaded } from "@/lib/use-loaded";
import { useApp } from "./AppProvider";
import { TypeFilter, type TypeFilterValue } from "./TypeFilter";
import { WatchRow } from "./WatchRow";

const keyOf = (item: WatchlistItem) => titleKey(item.mediaType, item.tmdbId);

/** Favourites first, then most recently added. */
const byPriority = (a: WatchlistItem, b: WatchlistItem) =>
  Number(b.favourite) - Number(a.favourite) || b.addedAt.localeCompare(a.addedAt);

function Section({
  title,
  hint,
  items,
  availability,
}: {
  title: string;
  hint?: string;
  items: WatchlistItem[];
  availability: Record<string, number[]> | undefined;
}) {
  if (items.length === 0) return null;
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">
          {title} <span className="font-normal text-muted">{items.length}</span>
        </h2>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <WatchRow key={keyOf(item)} item={item} streamingOn={availability?.[keyOf(item)]} />
        ))}
      </ul>
    </section>
  );
}

export function WatchlistView() {
  const { items, profile } = useApp();
  const [tab, setTab] = useState<"to_watch" | "watched">("to_watch");
  const [type, setType] = useState<TypeFilterValue>("all");

  const toWatchAll = items.filter((item) => item.status === "to_watch");
  const watchedAll = items.filter((item) => item.status === "watched");

  const keys = toWatchAll.map(keyOf).sort();
  const { region } = profile;
  const lookup = useLoaded(keys.length ? `${region}|${keys.join(",")}` : null, async () => ({
    region,
    byTitle: await fetchAvailability(keys, region),
  }));
  // While the list changes (a title removed or marked watched), keep showing the
  // last answer for this country rather than flashing a loading state.
  const settled =
    lookup.data ?? (lookup.loading && lookup.previous?.region === region ? lookup.previous : undefined);
  const availability = settled?.byTitle;

  const matchesType = (item: WatchlistItem) => type === "all" || item.mediaType === type;
  const toWatch = toWatchAll.filter(matchesType).sort(byPriority);
  const watched = watchedAll
    .filter(matchesType)
    .sort((a, b) => (b.watchedAt ?? "").localeCompare(a.watchedAt ?? ""));

  const hasServices = profile.providerIds.length > 0;
  const onMyServices = (item: WatchlistItem) =>
    (availability?.[keyOf(item)] ?? []).some((id) => profile.providerIds.includes(id));
  const ready = toWatch.filter(onMyServices);
  const elsewhere = toWatch.filter((item) => !onMyServices(item));

  const tabs = [
    { value: "to_watch" as const, label: "To watch", count: toWatchAll.length },
    { value: "watched" as const, label: "Watched", count: watchedAll.length },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Watch next</h1>
          <p className="text-muted">Your list, matched to your services in {regionName(profile.region)}.</p>
        </div>
        <Link
          href="/discover"
          className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
        >
          Add titles
        </Link>
      </div>

      {!hasServices && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent/10 p-4 text-sm">
          <p>Choose the streaming services you subscribe to, so your list can show what is ready to watch.</p>
          <Link href="/services" className="font-semibold text-accent hover:underline">
            Choose services →
          </Link>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 text-sm">
          {tabs.map((t) => (
            <button
              key={t.value}
              onClick={() => setTab(t.value)}
              aria-pressed={tab === t.value}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                tab === t.value ? "bg-raised text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {t.label} <span className="text-muted">{t.count}</span>
            </button>
          ))}
        </div>
        <TypeFilter value={type} onChange={setType} />
      </div>

      {lookup.error && tab === "to_watch" && (
        <p className="text-sm text-bad">Could not check where these are streaming: {lookup.error}</p>
      )}

      {tab === "to_watch" &&
        (toWatch.length === 0 ? (
          <Empty>
            {toWatchAll.length === 0
              ? "Nothing on your list yet. Find something to watch in Discover."
              : "Nothing of this kind on your list."}
          </Empty>
        ) : lookup.loading && !availability ? (
          <p className="text-sm text-muted">Checking where your titles are streaming…</p>
        ) : hasServices && availability ? (
          <>
            <Section title="Ready to watch" hint="Streaming on your services now." items={ready} availability={availability} />
            <Section
              title="Not on your services"
              hint="Streaming elsewhere, or not streaming at the moment."
              items={elsewhere}
              availability={availability}
            />
          </>
        ) : (
          <Section title="To watch" items={toWatch} availability={availability} />
        ))}

      {tab === "watched" &&
        (watched.length === 0 ? (
          <Empty>Titles you mark as watched show up here.</Empty>
        ) : (
          <Section title="Watched" items={watched} availability={undefined} />
        ))}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">
      {children}
    </p>
  );
}
