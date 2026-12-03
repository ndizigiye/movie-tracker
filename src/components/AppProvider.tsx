"use client";

import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { fetchProviders, fetchTitle } from "@/lib/api";
import { DEFAULT_REGION } from "@/lib/regions";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import type {
  CatalogSource,
  MediaType,
  Profile,
  Provider,
  TitleSummary,
  WatchlistItem,
  WatchStatus,
} from "@/lib/types";
import { titleKey } from "@/lib/types";

interface WatchlistRow {
  tmdb_id: number;
  media_type: MediaType;
  title: string;
  year: number | null;
  poster_path: string | null;
  status: WatchStatus;
  favourite: boolean;
  added_at: string;
  watched_at: string | null;
}

const fromRow = (row: WatchlistRow): WatchlistItem => ({
  tmdbId: row.tmdb_id,
  mediaType: row.media_type,
  title: row.title,
  year: row.year,
  posterPath: row.poster_path,
  status: row.status,
  favourite: row.favourite,
  addedAt: row.added_at,
  watchedAt: row.watched_at,
});

const DEFAULT_PROFILE: Profile = { region: DEFAULT_REGION, providerIds: [] };

/** Fetches a user's profile and watchlist; `error` is set when the load failed. */
async function fetchUserData(
  supabase: SupabaseClient,
  uid: string,
): Promise<{ profile: Profile; items: WatchlistItem[]; error?: undefined } | { error: string }> {
  const [profileRes, itemsRes] = await Promise.all([
    supabase.from("profiles").select("region, provider_ids").eq("id", uid).maybeSingle(),
    supabase.from("watchlist_items").select("*").order("added_at", { ascending: false }),
  ]);
  const failure = profileRes.error ?? itemsRes.error;
  if (failure) return { error: failure.message };
  return {
    // No row yet on first sign-in; it is created the first time settings are saved.
    profile: profileRes.data
      ? { region: profileRes.data.region, providerIds: profileRes.data.provider_ids ?? [] }
      : DEFAULT_PROFILE,
    items: (itemsRes.data as WatchlistRow[]).map(fromRow),
  };
}

interface AppState {
  /** False until the saved session (if any) has been restored. */
  authReady: boolean;
  user: User | null;
  /** True once the signed-in user's profile and watchlist have loaded. */
  dataReady: boolean;
  profile: Profile;
  items: WatchlistItem[];
  /** Streaming services offered in the user's region. */
  providers: Provider[];
  providerById: Map<number, Provider>;
  source: CatalogSource | null;
  error: string | null;
  clearError: () => void;
  /** Adds or removes one of the user's streaming services. */
  toggleProvider: (id: number) => void;
  /** Switches country; services differ per country, so the selection is cleared. */
  setRegion: (region: string) => void;
  findItem: (mediaType: MediaType, id: number) => WatchlistItem | undefined;
  addItem: (title: TitleSummary) => void;
  removeItem: (mediaType: MediaType, id: number) => void;
  updateItem: (
    mediaType: MediaType,
    id: number,
    patch: { status?: WatchStatus; favourite?: boolean },
  ) => void;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside <AppProvider>");
  return value;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  // Without Supabase there is no session to wait for.
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [catalog, setCatalog] = useState<{
    region: string;
    providers: Provider[];
    source: CatalogSource;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const userId = user?.id ?? null;

  // Mirrors `profile` for event handlers, so two changes made before the next
  // render both build on the latest value.
  const profileRef = useRef(DEFAULT_PROFILE);
  const applyProfile = useCallback((next: Profile) => {
    profileRef.current = next;
    setProfile(next);
  }, []);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    // Fires once with the restored session, then on every sign-in and sign-out.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user ?? null;
      setUser((prev) => (prev?.id === next?.id ? prev : next));
      if (!next) {
        applyProfile(DEFAULT_PROFILE);
        setItems([]);
        setLoadedFor(null);
      }
      setAuthReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, [applyProfile]);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !userId) return;
    let cancelled = false;
    fetchUserData(supabase, userId).then((loaded) => {
      if (cancelled) return;
      if (loaded.error !== undefined) {
        setError(`Could not load your watchlist: ${loaded.error}`);
        return;
      }
      applyProfile(loaded.profile);
      setItems(loaded.items);
      setLoadedFor(userId);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, applyProfile]);

  const region = profile.region;
  useEffect(() => {
    let cancelled = false;
    fetchProviders(region)
      .then((data) => {
        if (!cancelled) setCatalog({ region, providers: data.providers, source: data.source });
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [region]);

  // Titles added while the site ran on the demo catalogue were saved without
  // artwork. Once live data is available, look each one up and keep its poster.
  const live = catalog?.source === "tmdb";
  const posterLookups = useRef(new Set<string>());
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !live || !userId || loadedFor !== userId) return;
    for (const item of items) {
      const key = titleKey(item.mediaType, item.tmdbId);
      // One lookup per title per visit; a title TMDB has no poster for stays as it is.
      if (item.posterPath || posterLookups.current.has(`${userId}|${key}`)) continue;
      posterLookups.current.add(`${userId}|${key}`);
      fetchTitle(item.mediaType, item.tmdbId, region)
        .then(async ({ title }) => {
          const posterPath = title?.posterPath;
          if (!posterPath) return;
          setItems((prev) =>
            prev.map((i) => (titleKey(i.mediaType, i.tmdbId) === key ? { ...i, posterPath } : i)),
          );
          // If saving fails the poster still shows now, and the next visit tries again.
          await supabase
            .from("watchlist_items")
            .update({ poster_path: posterPath })
            .eq("user_id", userId)
            .eq("media_type", item.mediaType)
            .eq("tmdb_id", item.tmdbId);
        })
        .catch(() => {});
    }
  }, [live, userId, loadedFor, items, region]);

  /**
   * Every change is shown immediately and then written to the database. Writes
   * go out strictly one after another: two requests in flight at once can be
   * committed in either order, which would let an older change overwrite a newer
   * one. If a write fails, the screen is reset to what the database holds.
   */
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  const write = useCallback(
    (
      problem: string,
      run: (supabase: SupabaseClient, uid: string) => PromiseLike<{ error: { message: string } | null }>,
    ) => {
      const supabase = getSupabase();
      if (!supabase || !userId) return;
      writeQueue.current = writeQueue.current.then(async () => {
        const failure = await Promise.resolve(run(supabase, userId)).then(
          (result) => result.error,
          (thrown: unknown) => ({ message: thrown instanceof Error ? thrown.message : String(thrown) }),
        );
        if (!failure) return;
        setError(`${problem}: ${failure.message}`);
        const fresh = await fetchUserData(supabase, userId).catch(() => null);
        if (fresh && fresh.error === undefined) {
          applyProfile(fresh.profile);
          setItems(fresh.items);
        }
      });
    },
    [userId, applyProfile],
  );

  const saveProfile = useCallback(
    (next: Profile) => {
      applyProfile(next);
      write("Could not save your settings", (supabase, uid) =>
        supabase.from("profiles").upsert({
          id: uid,
          region: next.region,
          provider_ids: next.providerIds,
          updated_at: new Date().toISOString(),
        }),
      );
    },
    [applyProfile, write],
  );

  const toggleProvider = useCallback(
    (id: number) => {
      const current = profileRef.current;
      const providerIds = current.providerIds.includes(id)
        ? current.providerIds.filter((other) => other !== id)
        : [...current.providerIds, id];
      saveProfile({ ...current, providerIds });
    },
    [saveProfile],
  );

  const setRegion = useCallback(
    (next: string) => {
      if (next !== profileRef.current.region) saveProfile({ region: next, providerIds: [] });
    },
    [saveProfile],
  );

  const findItem = useCallback(
    (mediaType: MediaType, id: number) =>
      items.find((item) => item.mediaType === mediaType && item.tmdbId === id),
    [items],
  );

  const addItem = useCallback(
    (title: TitleSummary) => {
      const item: WatchlistItem = {
        tmdbId: title.id,
        mediaType: title.mediaType,
        title: title.title,
        year: title.year,
        posterPath: title.posterPath,
        status: "to_watch",
        favourite: false,
        addedAt: new Date().toISOString(),
        watchedAt: null,
      };
      const key = titleKey(item.mediaType, item.tmdbId);
      setItems((prev) =>
        prev.some((i) => titleKey(i.mediaType, i.tmdbId) === key) ? prev : [item, ...prev],
      );
      write(`Could not add "${item.title}"`, async (supabase, uid) => {
        const { error: failure } = await supabase.from("watchlist_items").insert({
          user_id: uid,
          tmdb_id: item.tmdbId,
          media_type: item.mediaType,
          title: item.title,
          year: item.year,
          poster_path: item.posterPath,
        });
        // 23505: already on the list (added from another device), which is fine.
        return { error: failure?.code === "23505" ? null : failure };
      });
    },
    [write],
  );

  const removeItem = useCallback(
    (mediaType: MediaType, id: number) => {
      const key = titleKey(mediaType, id);
      setItems((prev) => prev.filter((i) => titleKey(i.mediaType, i.tmdbId) !== key));
      write("Could not remove the title", (supabase, uid) =>
        supabase
          .from("watchlist_items")
          .delete()
          .eq("user_id", uid)
          .eq("media_type", mediaType)
          .eq("tmdb_id", id),
      );
    },
    [write],
  );

  const updateItem = useCallback(
    (mediaType: MediaType, id: number, patch: { status?: WatchStatus; favourite?: boolean }) => {
      const key = titleKey(mediaType, id);
      const change: Partial<WatchlistItem> = { ...patch };
      if (patch.status) {
        change.watchedAt = patch.status === "watched" ? new Date().toISOString() : null;
      }
      setItems((prev) =>
        prev.map((i) => (titleKey(i.mediaType, i.tmdbId) === key ? { ...i, ...change } : i)),
      );
      // Send only the columns that changed, so queued changes to the same
      // title (favourite, then watched) cannot undo each other.
      const columns: Record<string, unknown> = {};
      if (change.status !== undefined) columns.status = change.status;
      if (change.favourite !== undefined) columns.favourite = change.favourite;
      if (change.watchedAt !== undefined) columns.watched_at = change.watchedAt;
      write("Could not update the title", (supabase, uid) =>
        supabase
          .from("watchlist_items")
          .update(columns)
          .eq("user_id", uid)
          .eq("media_type", mediaType)
          .eq("tmdb_id", id),
      );
    },
    [write],
  );

  const signOut = useCallback(async () => {
    await getSupabase()?.auth.signOut();
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AppState>(() => {
    // Hide the previous region's services while the new region's list loads.
    const providers = catalog?.region === region ? catalog.providers : [];
    return {
      authReady,
      user,
      dataReady: userId !== null && loadedFor === userId,
      profile,
      items,
      providers,
      providerById: new Map(providers.map((p) => [p.id, p])),
      source: catalog?.source ?? null,
      error,
      clearError,
      toggleProvider,
      setRegion,
      findItem,
      addItem,
      removeItem,
      updateItem,
      signOut,
    };
  }, [
    authReady,
    user,
    userId,
    loadedFor,
    profile,
    items,
    catalog,
    region,
    error,
    clearError,
    toggleProvider,
    setRegion,
    findItem,
    addItem,
    removeItem,
    updateItem,
    signOut,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
