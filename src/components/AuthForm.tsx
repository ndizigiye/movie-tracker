"use client";

import { useEffect, useState } from "react";
import { getSupabase, isProviderEnabled } from "@/lib/supabase";
import { GoogleIcon } from "./Icons";

type Mode = "sign-in" | "sign-up";

/**
 * Why a sign-in that left the site (Google, or an emailed link) failed. The
 * auth server reports it in the address the visitor is sent back to.
 */
function redirectError(): string | null {
  if (typeof window === "undefined") return null;
  const { hash, search } = window.location;
  for (const part of [hash.slice(1), search.slice(1)]) {
    const params = new URLSearchParams(part);
    const message = params.get("error_description") ?? params.get("error");
    if (message) return message;
  }
  return null;
}

export function AuthForm() {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(redirectError);
  const [notice, setNotice] = useState<string | null>(null);

  // Once shown, take the failure out of the address so a reload starts clean.
  useEffect(() => {
    if (redirectError()) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
  }, []);

  const supabase = getSupabase();
  if (!supabase) {
    return (
      <p className="rounded-lg border border-line bg-surface p-4 text-sm text-muted">
        Accounts are not configured yet. Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
        and <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, then restart the
        app.
      </p>
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    setNotice(null);

    if (mode === "sign-in") {
      const { error: failure } = await supabase.auth.signInWithPassword({ email, password });
      if (failure) setError(failure.message);
    } else {
      const { data, error: failure } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (failure) setError(failure.message);
      // No session means the project requires the address to be confirmed first.
      else if (!data.session) setNotice("Check your inbox to confirm your email, then sign in.");
    }
    setBusy(false);
  }

  async function continueWithGoogle() {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    setNotice(null);

    // Without this check, a project that has not enabled Google would strand
    // the visitor on the auth server's raw error page.
    if (!(await isProviderEnabled("google"))) {
      setError("Google sign-in is not switched on for this site yet.");
    } else {
      // On success the browser leaves for Google and returns signed in.
      const { error: failure } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + window.location.pathname,
          // Always offer the account chooser: households share a browser.
          queryParams: { prompt: "select_account" },
        },
      });
      if (failure) setError(failure.message);
    }
    setBusy(false);
  }

  const field =
    "w-full rounded-md border border-line bg-bg px-3 py-2 text-sm placeholder:text-muted/60";

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-line bg-surface p-6">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-bg p-1 text-sm">
        {(["sign-in", "sign-up"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setMode(value);
              setError(null);
              setNotice(null);
            }}
            aria-pressed={mode === value}
            className={`rounded-md py-1.5 transition-colors ${
              mode === value ? "bg-raised text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {value === "sign-in" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <label className="block space-y-1.5 text-sm">
        <span className="text-muted">Email</span>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className={field}
        />
      </label>

      <label className="block space-y-1.5 text-sm">
        <span className="text-muted">Password</span>
        <input
          type="password"
          required
          minLength={6}
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={field}
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-good">
          {notice}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-md bg-accent py-2 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "One moment…" : mode === "sign-in" ? "Sign in" : "Create account"}
      </button>

      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <button
        type="button"
        onClick={continueWithGoogle}
        disabled={busy}
        className="flex w-full items-center justify-center gap-2.5 rounded-md border border-[#747775] bg-white py-2 text-sm font-medium text-[#1f1f1f] transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        <GoogleIcon />
        Continue with Google
      </button>
    </form>
  );
}
