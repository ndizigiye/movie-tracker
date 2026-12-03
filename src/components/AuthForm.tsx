"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase";

type Mode = "sign-in" | "sign-up";

export function AuthForm() {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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
    </form>
  );
}
