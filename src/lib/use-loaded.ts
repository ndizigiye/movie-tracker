"use client";

import { useEffect, useState } from "react";

/**
 * Loads data for `key` and reports whether what it holds is current.
 * Passing a null key skips loading. A new key leaves `data` undefined until
 * its own result arrives, so stale results never show under a new request;
 * `previous` is the last result for any key, for callers that would rather
 * keep showing it than flash a loading state.
 */
export function useLoaded<T>(
  key: string | null,
  load: () => Promise<T>,
): { data: T | undefined; previous: T | undefined; loading: boolean; error: string | null } {
  const [result, setResult] = useState<{ key: string; data?: T; error?: string } | null>(null);

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    load()
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((e: Error) => {
        if (!cancelled) setResult({ key, error: e.message });
      });
    return () => {
      cancelled = true;
    };
    // `load` is identified by `key`; callers pass a fresh closure every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = result && result.key === key ? result : null;
  return {
    data: current?.data,
    previous: result?.data,
    loading: key !== null && current === null,
    error: current?.error ?? null,
  };
}
