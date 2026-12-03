"use client";

import { useApp } from "./AppProvider";

export function Footer() {
  const { source } = useApp();
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-5xl px-4 py-5 text-xs leading-relaxed text-muted">
        {source === "sample" && (
          <p>
            Demo catalogue: a small built-in set of titles. Which service carries which title is
            illustrative, not current. Set <code className="font-mono">TMDB_API_KEY</code> for live
            data.
          </p>
        )}
        {source === "tmdb" && (
          <p>
            This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming
            availability is provided by JustWatch.
          </p>
        )}
      </div>
    </footer>
  );
}
