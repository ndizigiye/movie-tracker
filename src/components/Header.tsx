"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useApp } from "./AppProvider";

const LINKS = [
  { href: "/", label: "Watchlist" },
  { href: "/discover", label: "Discover" },
  { href: "/services", label: "My services" },
];

function NavLinks() {
  const pathname = usePathname();
  return LINKS.map((link) => {
    const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
    return (
      <Link
        key={link.href}
        href={link.href}
        aria-current={active ? "page" : undefined}
        className={`rounded-md px-3 py-1.5 transition-colors ${
          active ? "bg-raised text-ink" : "text-muted hover:text-ink"
        }`}
      >
        {link.label}
      </Link>
    );
  });
}

/**
 * Everything that depends on who is signed in renders only once the session is
 * known, which is always after hydration, so the server HTML (signed out) and
 * the first client render agree. The header itself must therefore stay outside
 * any Suspense boundary: a boundary hydrates late, possibly after the session
 * has loaded.
 */
export function Header() {
  const { user, signOut } = useApp();

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex min-h-14 max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-accent text-xs font-bold text-accent-ink">
            ▶
          </span>
          Movie Tracker
        </Link>

        {user && (
          <nav className="order-last flex w-full gap-1 text-sm sm:order-none sm:w-auto">
            {/* The current path is only known per request on dynamic routes. */}
            <Suspense>
              <NavLinks />
            </Suspense>
          </nav>
        )}

        {user && (
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden max-w-48 truncate text-muted md:inline">{user.email}</span>
            <button
              onClick={signOut}
              className="rounded-md border border-line px-3 py-1.5 text-muted transition-colors hover:text-ink"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
