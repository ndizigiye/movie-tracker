# 4. Solution Strategy

Movie Tracker is a single Next.js application whose user interface runs in the
browser and reaches its data over two separate paths: account data goes straight
from the browser to Supabase, and catalogue data goes through the application's
own Catalogue API to TMDB. The rest of this section lists the few choices that
follow from that and shape everything else.

## Technology choices

| Choice | Used for | Where to see it |
| --- | --- | --- |
| Next.js 16.5.0 (App Router) with React 19.3.1 and TypeScript 5 in strict mode | One application that holds both the Pages and the Catalogue API | `package.json`, `tsconfig.json`, `src/app/` |
| Supabase (authentication and Postgres) | Sign-in and all per-user storage, so the application has no database code of its own on the server | `src/lib/supabase.ts`, `supabase/migrations/` |
| TMDB API | Titles, artwork, trailers and streaming availability per country | `src/lib/tmdb.ts` |
| Tailwind CSS 4.3.3 | Styling, with the colour and font tokens defined once | `src/app/globals.css` |

The versions and conventions that constrain these choices are in
[Architecture Constraints](02-architecture-constraints.md).

> **Open question:** Why were Next.js, Supabase and TMDB chosen over the
> alternatives? The README and the commit history name the stack but give no
> reasons. The answers belong in [Architecture Decisions](09-architecture-decisions.md).

## Top-level decomposition

The structure follows the two data paths. Both end in the browser, which is the
only place where a user's data and the catalogue are combined.

- **User interface in the browser.** The Pages fetch no data. Each one wraps a
  view from the UI Components in `SignedIn`, which shows the sign-in form until
  a session exists. The AppProvider, mounted once in `src/app/layout.tsx`, holds
  the session, the profile and the watchlist for all views.
- **Account data path.** The AppProvider and the sign-in form use the Supabase
  Client to talk to Supabase directly from the browser. No server code in this
  repository reads or writes account data.
- **Catalogue data path.** The UI Components call the Catalogue API through the
  API Client. The Catalogue API hands each request to the Catalogue, which
  answers from the TMDB Client when `TMDB_API_KEY` is set and from the Demo
  Catalogue otherwise. The Catalogue API does not know who is calling: it
  receives the country, service ids and title ids as request parameters and
  performs no authentication.

The split of the watchlist into "Ready to watch" and "Not on your services" is
therefore computed in the browser (`src/components/WatchlistView.tsx`), from the
watchlist and the subscribed services on one side and the availability returned
by the Catalogue API on the other.

The building blocks and their dependencies are described in the
[Building Block View](05-building-block-view.md), and the flows across them in
the [Runtime View](06-runtime-view.md).

## How the quality goals are reached

The first table takes the quality goals from
[Introduction and Goals](01-introduction-and-goals.md) in the order given there.

| Quality goal | Approach | Where to see it |
| --- | --- | --- |
| Each user's data is private | Each of the two tables has a row level security policy that limits every operation to the signed-in owner. This is what makes it acceptable for the browser to hold the Supabase publishable key and query the database directly. | `supabase/migrations/`, `.env.example` |
| The TMDB credential stays on the server | `TMDB_API_KEY` is read only by the Catalogue and the TMDB Client, which run on the server. The browser calls only the application's own `/api/*` routes. | `src/lib/catalog.ts`, `src/lib/tmdb.ts`, `src/lib/api.ts` |
| Changes are not lost or reordered | Every change is shown at once and then written to Supabase. Writes are sent strictly one after another and carry only the columns that changed. When a write fails, the browser reloads the profile and watchlist from the database. | `src/components/AppProvider.tsx` |
| Usable before it is fully configured | Without the TMDB key the Catalogue serves the Demo Catalogue. Its titles carry real TMDB ids, so a watchlist built in demo mode stays valid once live data is switched on. The sign-in form says so when Supabase or the Google provider is not set up. | `src/lib/catalog.ts`, `src/lib/sample-data.ts`, `src/components/AuthForm.tsx` |
| The YouTube player is loaded only on request | A trailer is shown as a still image, which comes from YouTube's image host. YouTube's player is loaded only when the user presses play, and from YouTube's no-cookie domain. | `src/components/Trailers.tsx`, `src/lib/api.ts` |

The code also works for three qualities that section 1 does not name. They are
*derived from code* and not confirmed as goals.

| Quality | Approach | Where to see it |
| --- | --- | --- |
| The watchlist appears without waiting for the catalogue | Watchlist rows store the title, year and poster path, so the list is drawn from Supabase alone. Only availability is looked up from the catalogue, and while the list changes the last answer for the same country stays on screen. | `supabase/migrations/`, `src/components/WatchlistView.tsx` |
| Few and fast calls to TMDB | The TMDB Client's lookups are marked for caching with the `"use cache"` directive, with a lifetime of hours (titles, search, discover, availability) or days (the list of services). `cacheComponents` is enabled in the Next.js configuration. Service ids are sorted and de-duplicated first so that equal requests share a cache entry. | `src/lib/tmdb.ts`, `src/lib/catalog.ts`, `next.config.ts` |
| A failing external service degrades the result, not the page | A failed availability lookup for one title does not fail the list it belongs to. The Catalogue API answers an upstream failure with status 502 and a general message, which the view shows to the user. The check whether Google sign-in is enabled answers yes when it cannot be made. | `src/lib/tmdb.ts`, `src/lib/catalog.ts`, `src/lib/api-params.ts`, `src/lib/supabase.ts` |

How these mechanisms work in detail is described in
[Cross-cutting Concepts](08-crosscutting-concepts.md); the scenarios that make
the goals measurable are in [Quality Requirements](10-quality-requirements.md).

> **Open question:** Are responsiveness, economy with TMDB requests and
> tolerance of failing external services intended quality goals? If so they
> belong in section 1 with a priority.
