"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { backdropUrl, fetchTitle } from "@/lib/api";
import { regionName } from "@/lib/regions";
import type { MediaType, Provider } from "@/lib/types";
import { titleKey } from "@/lib/types";
import { useLoaded } from "@/lib/use-loaded";
import { useApp } from "./AppProvider";
import { CheckIcon, PlusIcon, StarIcon } from "./Icons";
import { Poster } from "./Poster";
import { ProviderChip } from "./ProviderChip";
import { Trailers } from "./Trailers";

function formatRuntime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

function Offers({ label, providers, mine }: { label: string; providers: Provider[]; mine: number[] }) {
  if (providers.length === 0) return null;
  // The user's own services first.
  const sorted = [...providers].sort(
    (a, b) => Number(mine.includes(b.id)) - Number(mine.includes(a.id)),
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-16 text-sm text-muted">{label}</span>
      {sorted.map((provider) => (
        <ProviderChip key={provider.id} provider={provider} mine={mine.includes(provider.id)} />
      ))}
    </div>
  );
}

export function TitleView() {
  const params = useParams<{ type: string; id: string }>();
  const { profile, findItem, addItem, removeItem, updateItem } = useApp();

  const mediaType: MediaType | null =
    params.type === "movie" || params.type === "tv" ? params.type : null;
  const id = /^\d{1,9}$/.test(params.id) ? Number(params.id) : null;
  const valid = mediaType !== null && id !== null;

  const { data, loading, error } = useLoaded(
    valid ? `${mediaType}:${id}|${profile.region}` : null,
    () => fetchTitle(mediaType!, id!, profile.region),
  );

  if (loading) {
    return <div className="h-80 animate-pulse rounded-xl bg-surface" aria-busy="true" />;
  }
  if (error) return <p className="text-sm text-bad">{error}</p>;

  const title = data?.title;
  if (!valid || !title) {
    return (
      <div className="space-y-3 py-10 text-center">
        <p className="text-muted">That title could not be found.</p>
        <Link href="/discover" className="text-accent hover:underline">
          Back to Discover
        </Link>
      </div>
    );
  }

  const item = findItem(title.mediaType, title.id);
  const onMine = title.offers.stream.some((p) => profile.providerIds.includes(p.id));
  const anyOffer =
    title.offers.stream.length + title.offers.rent.length + title.offers.buy.length > 0;

  const facts = [
    title.year,
    title.mediaType === "movie" ? "Movie" : "Series",
    title.runtimeMinutes ? formatRuntime(title.runtimeMinutes) : null,
    title.seasons ? `${title.seasons} season${title.seasons === 1 ? "" : "s"}` : null,
    title.rating ? `★ ${title.rating.toFixed(1)}` : null,
  ].filter(Boolean);

  // Border and text colour are added per button, so "on" states are not fighting a default.
  const secondary =
    "inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm transition-colors";
  const idle = "border-line hover:border-muted";

  return (
    <article className="space-y-8">
      {title.backdropPath && (
        <div className="relative -mx-4 -mt-8 h-56 overflow-hidden sm:h-72">
          <img src={backdropUrl(title.backdropPath)} alt="" className="h-full w-full object-cover opacity-50" />
          <div className="absolute inset-0 bg-gradient-to-t from-bg to-transparent" />
        </div>
      )}

      <div className={`flex flex-col gap-6 sm:flex-row ${title.backdropPath ? "relative -mt-24 sm:-mt-32" : ""}`}>
        <Poster title={title.title} posterPath={title.posterPath} size="w500" className="w-40 shrink-0 text-lg shadow-2xl sm:w-52" />

        <div className="min-w-0 flex-1 space-y-5">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-semibold tracking-tight">{title.title}</h1>
            <p className="text-sm text-muted">{facts.join(" · ")}</p>
            {title.genres.length > 0 && <p className="text-sm text-muted">{title.genres.join(", ")}</p>}
          </div>

          <div className="flex flex-wrap gap-2">
            {!item ? (
              <button
                onClick={() => addItem(title)}
                className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
              >
                <PlusIcon /> Add to my list
              </button>
            ) : (
              <>
                <button
                  onClick={() =>
                    updateItem(title.mediaType, title.id, {
                      status: item.status === "watched" ? "to_watch" : "watched",
                    })
                  }
                  aria-pressed={item.status === "watched"}
                  className={`${secondary} ${item.status === "watched" ? "border-good/50 text-good" : idle}`}
                >
                  <CheckIcon /> {item.status === "watched" ? "Watched" : "Mark as watched"}
                </button>
                {item.status === "to_watch" && (
                  <button
                    onClick={() => updateItem(title.mediaType, title.id, { favourite: !item.favourite })}
                    aria-pressed={item.favourite}
                    className={`${secondary} ${item.favourite ? "border-accent/50 text-accent" : idle}`}
                  >
                    <StarIcon filled={item.favourite} /> Favourite
                  </button>
                )}
                <button onClick={() => removeItem(title.mediaType, title.id)} className={`${secondary} ${idle} text-muted`}>
                  Remove from my list
                </button>
              </>
            )}
          </div>

          {title.tagline && <p className="italic text-muted">{title.tagline}</p>}
          {title.overview && <p className="max-w-2xl leading-relaxed">{title.overview}</p>}

          <section className="space-y-3 rounded-xl border border-line bg-surface p-4">
            <h2 className="font-semibold">
              Where to watch in {regionName(profile.region)}
              {onMine && <span className="ml-2 text-sm font-normal text-good">On your services</span>}
            </h2>
            {anyOffer ? (
              <div className="space-y-2.5">
                <Offers label="Stream" providers={title.offers.stream} mine={profile.providerIds} />
                <Offers label="Rent" providers={title.offers.rent} mine={profile.providerIds} />
                <Offers label="Buy" providers={title.offers.buy} mine={profile.providerIds} />
              </div>
            ) : (
              <p className="text-sm text-muted">Not available to stream, rent or buy right now.</p>
            )}
            {title.watchLink && (
              <a href={title.watchLink} target="_blank" rel="noreferrer" className="inline-block text-sm text-accent hover:underline">
                All viewing options →
              </a>
            )}
          </section>
        </div>
      </div>

      {/* Keyed by title, so moving to another title never keeps the last one's player. */}
      <Trailers key={titleKey(title.mediaType, title.id)} title={title.title} trailers={title.trailers} />
    </article>
  );
}
