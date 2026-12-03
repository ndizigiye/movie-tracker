"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchDiscover, fetchSearch } from "@/lib/api";
import { useLoaded } from "@/lib/use-loaded";
import { useApp } from "./AppProvider";
import { SearchIcon } from "./Icons";
import { TitleCard } from "./TitleCard";
import { TypeFilter, type TypeFilterValue } from "./TypeFilter";

export function DiscoverView() {
  const { profile } = useApp();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<TypeFilterValue>("all");
  const [onlyMine, setOnlyMine] = useState(true);

  // Search as the user types, once they pause.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(input.trim()), 300);
    return () => clearTimeout(timer);
  }, [input]);

  const { region, providerIds } = profile;
  const hasServices = providerIds.length > 0;
  const restrict = onlyMine && hasServices;
  const searching = query.length > 0;

  // Search covers the whole catalogue; browsing asks for titles on the chosen services.
  const browseIds = restrict ? providerIds : [];
  const request = searching
    ? `search|${region}|${query}`
    : `browse|${region}|${type}|${browseIds.join(",")}`;
  const { data, loading, error } = useLoaded(request, () =>
    searching ? fetchSearch(query, region) : fetchDiscover(browseIds, type, region),
  );

  const results = (data?.results ?? []).filter(
    (title) =>
      (type === "all" || title.mediaType === type) &&
      (!restrict || title.providerIds.some((id) => providerIds.includes(id))),
  );

  const heading = searching
    ? `Results for “${query}”`
    : restrict
      ? "Popular on your services"
      : "Popular right now";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Discover</h1>
        <p className="text-muted">Search for a title, or browse what is streaming.</p>
      </div>

      <label className="relative block">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
          <SearchIcon />
        </span>
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Search movies and series"
          aria-label="Search movies and series"
          className="w-full rounded-lg border border-line bg-surface py-2.5 pl-10 pr-3 placeholder:text-muted/70"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <TypeFilter value={type} onChange={setType} />
        {hasServices ? (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
            Only on my services
          </label>
        ) : (
          <Link href="/services" className="text-sm text-accent hover:underline">
            Choose your services to filter →
          </Link>
        )}
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{heading}</h2>
        {error ? (
          <p className="text-sm text-bad">{error}</p>
        ) : loading ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5" aria-busy="true">
            {Array.from({ length: 10 }, (_, i) => (
              <li key={i} className="aspect-[2/3] animate-pulse rounded-lg bg-surface" />
            ))}
          </ul>
        ) : results.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">
            {searching && restrict
              ? "No matches on your services. Untick “Only on my services” to search everywhere."
              : "Nothing found."}
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {results.map((title) => (
              <TitleCard key={`${title.mediaType}:${title.id}`} title={title} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
