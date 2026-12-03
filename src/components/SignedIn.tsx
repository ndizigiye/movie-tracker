"use client";

import { useApp } from "./AppProvider";
import { AuthForm } from "./AuthForm";

/**
 * Renders its children once a signed-in user's data has loaded; otherwise a
 * loading placeholder or the sign-in screen.
 */
export function SignedIn({ children }: { children: React.ReactNode }) {
  const { authReady, user, dataReady } = useApp();

  if (!authReady || (user && !dataReady)) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-surface" />
        ))}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto grid max-w-4xl items-center gap-10 py-6 md:grid-cols-2 md:py-14">
        <div className="space-y-4">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Know what to watch next, on the services you already pay for.
          </h1>
          <p className="text-muted">
            Keep one watchlist for movies and series. Tell it which streaming services you subscribe
            to, and it shows what you can start watching tonight.
          </p>
        </div>
        <AuthForm />
      </div>
    );
  }

  return <>{children}</>;
}
