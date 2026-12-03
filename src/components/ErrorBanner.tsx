"use client";

import { useApp } from "./AppProvider";
import { CloseIcon } from "./Icons";

export function ErrorBanner() {
  const { error, clearError } = useApp();
  if (!error) return null;
  return (
    <div role="alert" className="border-b border-bad/30 bg-bad/10">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2 text-sm">
        <span>{error}</span>
        <button
          onClick={clearError}
          aria-label="Dismiss"
          className="rounded p-1 text-muted hover:text-ink"
        >
          <CloseIcon />
        </button>
      </div>
    </div>
  );
}
