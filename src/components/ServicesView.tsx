"use client";

import { useState } from "react";
import { logoUrl } from "@/lib/api";
import { REGIONS, regionName } from "@/lib/regions";
import { useApp } from "./AppProvider";
import { CheckIcon } from "./Icons";

export function ServicesView() {
  const { profile, providers, toggleProvider, setRegion } = useApp();
  const [filter, setFilter] = useState("");

  const selected = new Set(profile.providerIds);

  // A region outside the built-in list can only come from the database; keep it selectable.
  const regions = REGIONS.some((r) => r.code === profile.region)
    ? REGIONS
    : [...REGIONS, { code: profile.region, name: profile.region }];

  const needle = filter.trim().toLowerCase();
  const visible = providers.filter((p) => p.name.toLowerCase().includes(needle));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">My services</h1>
        <p className="text-muted">
          Tick the streaming services you subscribe to. Your watchlist uses them to show what is
          ready to watch. Changes save straight away.
        </p>
      </div>

      <label className="block max-w-xs space-y-1.5 text-sm">
        <span className="text-muted">Country</span>
        <select
          value={profile.region}
          onChange={(e) => setRegion(e.target.value)}
          className="w-full rounded-md border border-line bg-surface px-3 py-2"
        >
          {regions.map((region) => (
            <option key={region.code} value={region.code}>
              {region.name}
            </option>
          ))}
        </select>
        <span className="block text-xs text-muted">
          Changing country clears your selected services.
        </span>
      </label>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            Services in {regionName(profile.region)}{" "}
            <span className="font-normal text-muted">{selected.size} selected</span>
          </h2>
          {providers.length > 16 && (
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter services"
              aria-label="Filter services"
              className="rounded-md border border-line bg-surface px-3 py-1.5 text-sm placeholder:text-muted/70"
            />
          )}
        </div>

        {providers.length === 0 ? (
          <p className="text-sm text-muted">Loading services…</p>
        ) : (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {visible.map((provider) => {
              const on = selected.has(provider.id);
              return (
                <li key={provider.id}>
                  <button
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggleProvider(provider.id)}
                    className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left text-sm transition-colors ${
                      on
                        ? "border-accent/60 bg-accent/10"
                        : "border-line bg-surface hover:border-muted"
                    }`}
                  >
                    {provider.logoPath ? (
                      <img src={logoUrl(provider.logoPath)} alt="" className="h-8 w-8 rounded-md" />
                    ) : (
                      <span
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-sm font-bold text-white"
                        style={{ background: provider.color ?? "#6b7280" }}
                        aria-hidden
                      >
                        {provider.name[0]}
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate font-medium">{provider.name}</span>
                    <span className={on ? "text-accent" : "invisible"}>
                      <CheckIcon />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
