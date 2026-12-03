# 8. Cross-cutting Concepts

The approaches below apply across several building blocks. The building blocks
themselves are described in the [Building Block View](05-building-block-view.md).
Monitoring is not covered because the code base has no approach for it; see
[Risks and Technical Debt](11-risks-and-technical-debt.md).

## 8.1 Domain model

The domain types live in `src/lib/types.ts` and are shared by the browser and
the server. Two of them are stored; the rest describe catalogue data that is
fetched on demand and never persisted.

```mermaid
erDiagram
    auth_users ||--o| profiles : "has settings"
    auth_users ||--o{ watchlist_items : "owns"
    profiles {
        uuid id PK "same value as the user id"
        text region "two-letter country code"
        integer provider_ids "array of TMDB provider ids"
    }
    watchlist_items {
        uuid id PK
        uuid user_id FK
        integer tmdb_id "unique per user and media_type"
        text media_type "movie or tv"
        text title
        integer year
        text poster_path
        text status "to_watch or watched"
        boolean favourite
        timestamptz added_at
        timestamptz watched_at
    }
```

| Element | Meaning | Where |
| --- | --- | --- |
| `auth_users` | The user table that Supabase authentication manages (`auth.users`). The application does not define it; both tables reference it and are deleted with it. | Supabase |
| `profiles` / `Profile` | One row per user: the country and the streaming services the user subscribes to. The row does not exist until the user first saves a setting; until then the application uses a default profile. | `supabase/migrations/`, `src/lib/types.ts` |
| `watchlist_items` / `WatchlistItem` | One row per title on a user's list, with status, favourite flag and timestamps. Title, year and poster path are copied in when the title is added, so the list renders without a catalogue call. | `supabase/migrations/`, `src/lib/types.ts` |

Catalogue types, not stored:

| Type | Meaning |
| --- | --- |
| `TitleSummary` | A movie or series as shown in lists, including the ids of the services that stream it in the requested country. |
| `TitleDetails` | A summary plus genres, runtime or season count, offers split into stream, rent and buy, a link to all viewing options, and trailers. |
| `Provider` | A streaming service, identified by a numeric id; in live data this is the TMDB provider id. |
| `Trailer` | A YouTube video id and a name. |
| `CatalogSource` | `sample` or `tmdb`: which catalogue answered a request (see 8.5). |

Rules that several building blocks rely on:

- **Title identity.** A title is identified by media type plus TMDB id. The
  helper `titleKey` in `src/lib/types.ts` renders this as `movie:123` or
  `tv:456`; the same form is used as a list key in the UI, as the request
  format of `/api/availability`, and as the key of its response. The database
  enforces the same identity with a unique constraint per user.
- **Streamable.** A service counts as streaming a title when the title is
  included with a subscription, free, or free with advertising. Rent and buy
  offers are kept separate and never make a title "ready to watch". The rule is
  implemented once in the TMDB Client (`src/lib/tmdb.ts`).
- **Ready to watch.** A to-watch item is ready when at least one service that
  streams it is among the user's services. This is computed in the browser from
  the profile and a fresh availability lookup (`src/components/WatchlistView.tsx`);
  availability is never stored.
- **Unknown is not empty.** In availability results a title with no entry means
  the lookup failed or the title is unknown, while an empty list means it is not
  streaming anywhere. `src/lib/catalog.ts` and the UI Components keep the two
  apart.
- **Naming.** Database columns are snake case, TypeScript fields are camel case.
  The mapping is done in one place, the AppProvider.

## 8.2 Authentication and authorisation

Authentication is delegated to Supabase and runs entirely in the browser.

- The Supabase Client (`src/lib/supabase.ts`) creates one client from the public
  project URL and publishable key. `src/components/AuthForm.tsx` offers email
  and password sign-in, sign-up, and "Continue with Google", which redirects to
  Google through Supabase and back to the page the visitor was on.
- The AppProvider subscribes to the client's auth state changes. That
  subscription is the single source of who is signed in; signing out clears the
  profile and watchlist held in memory.
- Every page wraps its content in `src/components/SignedIn.tsx`, which shows a
  loading placeholder until the session and the user's data are known, the
  sign-in screen when nobody is signed in, and the page content otherwise. This
  gate is a matter of user experience, not protection: it runs in the browser.
- Authorisation is enforced by the database. Both tables have row level security
  enabled, with one policy each, for the `authenticated` role only, that allows
  every operation on rows whose owner is the calling user
  (`supabase/migrations/`). The watchlist query in the AppProvider does not
  filter by user at all and relies on this policy to return only the caller's
  rows.
- The Catalogue API performs no authentication. Its routes return catalogue data
  only and never touch user data, and no server-side code sees the session.

The sign-in flows are shown in the [Runtime View](06-runtime-view.md).

## 8.3 Persistence and optimistic writes

User data is read and written from the browser straight to Supabase; there is no
server-side data access layer. All of it goes through the AppProvider
(`src/components/AppProvider.tsx`), which follows one pattern for every change:

1. The change is applied to the in-memory state immediately, so the UI updates
   without waiting.
2. The write is appended to a queue and sent only after the previous write has
   finished. Writes are strictly sequential so that an older change can never be
   committed after a newer one.
3. If a write fails, an error is shown and the profile and watchlist are
   reloaded from the database, which resets the screen to what is actually
   stored.

Supporting conventions: updates send only the columns that changed, so queued
changes to the same title cannot undo each other; adding a title that is already
on the list (for example from another device) is treated as success; the profile
is saved with an upsert, which also creates the row on first use.

The schema is versioned as SQL migrations in `supabase/migrations/`. Constraints
there (allowed status and media type values, the country code format, the unique
title per user) back up what the TypeScript types express.

## 8.4 Client state management

There is no state management library. State lives in three places:

| Kind of state | Where it lives | Examples |
| --- | --- | --- |
| Session and user data, shared by all pages | The AppProvider, a React context mounted once in `src/app/layout.tsx` and read through the `useApp` hook | Signed-in user, profile, watchlist, service list for the user's country, catalogue source, the global error message |
| Catalogue data for one view | The `useLoaded` hook in `src/lib/use-loaded.ts` | Search and browse results, title details, availability of the to-watch list |
| View state | Local component state | Selected tab, type filter, search input, selected trailer |

`useLoaded` identifies each request by a string key built from everything the
request depends on (country, query, filters). A result is only reported as
current while its key matches, so a late response for an old request is never
shown under a new one; the previous result stays available for views that prefer
to keep showing it over flashing a loading state. The same guard against late
responses is used by the effects inside the AppProvider.

The UI Components never call Supabase for data and never call `fetch` directly:
user data goes through `useApp`, catalogue data through the API Client
(`src/lib/api.ts`).

## 8.5 Catalogue source and demo fallback

All catalogue reads on the server go through the Catalogue (`src/lib/catalog.ts`).
For each call it uses the TMDB Client when `TMDB_API_KEY` is set and the Demo
Catalogue (`src/lib/sample-data.ts`) otherwise. Both sides return the same
shared types, so the Catalogue API and the browser are unaware of the difference
apart from one field: every Catalogue API response carries `source`, and
`src/components/Footer.tsx` uses it to show either a demo notice or the TMDB and
JustWatch attribution.

The Demo Catalogue is written with real TMDB title ids, so that a watchlist
built in demo mode remains valid after switching to live data. It has no
artwork and no trailers; `src/components/Poster.tsx` and
`src/components/ProviderChip.tsx` draw placeholders when a poster or logo path
is missing.

## 8.6 Caching

Caching is applied in one building block only, the TMDB Client. Each of its
exported lookups is marked with the `"use cache"` directive and given a lifetime
with `cacheLife` from `next/cache`: the list of services per country uses the
`days` profile; search, browse, title details and per-title availability use
`hours`. `next.config.ts` enables `cacheComponents`.

The function arguments identify a cache entry, which is why the Catalogue
removes duplicates from the list of service ids and sorts it before calling the
TMDB Client. Per-title availability is its own cached lookup and is reused by
search, browse and the availability route.

The repository configures no cache storage, so where entries are kept and
whether they are shared between server instances depends on the host; see the
[Deployment View](07-deployment-view.md). Nothing is cached in the database, and
the browser keeps catalogue results only for as long as a view is mounted (8.4).

## 8.7 Error handling and resilience

Errors are turned into a user-readable message at each boundary and are shown
either next to the content they affect or in a global banner. There is no retry
logic anywhere; the user retries by repeating the action or reloading.

| Boundary | Behaviour | Where |
| --- | --- | --- |
| TMDB Client | A non-success response from TMDB throws. A 404 for title details is the one exception and is returned as "no such title". | `src/lib/tmdb.ts` |
| Catalogue | A failed availability lookup for one title does not fail the request: in availability results the title is left out (unknown), in search and browse lists it is shown without services. | `src/lib/catalog.ts`, `src/lib/tmdb.ts` |
| Catalogue API | Every route runs its lookup through `respond`, which logs a thrown error with `console.error` and answers 502 with a fixed, generic message. Client errors answer 400. Error bodies always have the shape `{ "error": "..." }`. | `src/lib/api-params.ts` |
| API Client | A non-success response becomes an exception carrying the server's message, or a generic one. | `src/lib/api.ts` |
| Views | `useLoaded` captures the exception as an error text for that request, and the view renders it in place of the results. | `src/lib/use-loaded.ts`, `src/components/` |
| AppProvider | Failures loading or saving user data set one global message, shown by `src/components/ErrorBanner.tsx` until dismissed. A failed save also reloads the stored state (8.3). | `src/components/AppProvider.tsx` |
| Sign-in | Messages from Supabase are shown inside the form. A failure reported in the address after a redirect (Google, emailed link) is shown once and then removed from the address. | `src/components/AuthForm.tsx` |
| Sign-in provider check | The check whether Google sign-in is enabled answers "yes" when the check itself fails, so a network problem never blocks sign-in. | `src/lib/supabase.ts` |

The `console.error` call in `respond` is the only logging in the code base.

## 8.8 Input validation and security

**Request parameters.** The Catalogue API never passes raw request values on.
`src/lib/api-params.ts` and `src/lib/regions.ts` parse them into typed values:
media type must be `movie` or `tv`, ids must be short digit strings, the country
is normalised to a two-letter code. Most invalid input is normalised rather than
rejected: an unusable country falls back to the default, malformed ids are
dropped, the search text and id lists are truncated. Only an unknown title path
and an oversized availability request are answered with 400. The API Client
splits large availability requests into chunks that stay under the server's
limit.

**Credentials.** Three rules hold across the code:

- The TMDB credential is read only in server code (`src/lib/tmdb.ts`,
  `src/lib/catalog.ts`), which is imported only by the Catalogue API routes. The
  browser never calls TMDB's API; it calls `/api/*`.
- The Supabase URL and publishable key are public by design and are shipped to
  the browser. The data is protected by row level security (8.2), not by keeping
  the key secret.
- No service-role or other privileged Supabase key is used anywhere.

**Third-party content.** Trailer ids from TMDB are accepted only if they have
the shape of a YouTube id, because they end up in an embed address. The YouTube
player is not loaded until the visitor presses play; until then the page shows a
still image, and the player is served from YouTube's no-cookie domain
(`src/components/Trailers.tsx`, `src/lib/api.ts`). External links open in a new
tab with `rel="noreferrer"`. No component injects raw HTML. Posters, logos and
trailer stills are loaded by the browser directly from TMDB's and YouTube's
image hosts.

## 8.9 Configuration

All configuration comes from three environment variables, documented in
`.env.example`. Each optional part of the system degrades to a visible,
explained state rather than failing:

| Variable | Read by | If missing |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase Client | The sign-in screen explains that accounts are not configured; nothing else is reachable. |
| `TMDB_API_KEY` | Catalogue and TMDB Client, on the server | The Demo Catalogue is used and the footer says so. |

The TMDB Client accepts either kind of TMDB credential in the one variable and
chooses how to send it by its shape. Framework settings are in `next.config.ts`.
Which values each environment needs is covered in the
[Deployment View](07-deployment-view.md).

## 8.10 Rendering and hydration

The files under `src/app/` are thin: each page only places one view component
inside `SignedIn`, and `src/app/layout.tsx` wraps everything in the AppProvider
with the header, error banner and footer. The view components are client
components, and all data loading happens in the browser. The server output is
therefore the same for every visitor and contains no user data.

Two conventions follow from this and are noted in the code:

- Anything that depends on who is signed in renders only once the session is
  known, so the server output and the first render in the browser agree
  (`src/components/Header.tsx`).
- Parts that read request-specific values, such as the title id in the address
  or the current path, sit inside a `Suspense` boundary
  (`src/app/title/[type]/[id]/page.tsx`, `src/components/Header.tsx`).

## 8.11 Countries and language

Streaming availability differs per country, so a country code travels with
every catalogue request. The list of selectable countries, the default (`NL`)
and the normalisation are in `src/lib/regions.ts`; the user's choice is stored
in the profile, and the database accepts any two-letter upper-case code.
Because services differ per country, changing country clears the selected
services.

The user interface is in English only, with texts written directly in the
components. Catalogue texts are requested from TMDB in a fixed language
(`en-US`), independent of the chosen country.

## 8.12 User interface conventions

- **Styling.** Tailwind CSS utility classes are used directly in the components.
  Colours and fonts are defined once as theme tokens in `src/app/globals.css`
  (a single dark theme) and referenced by name, for example `bg-surface` or
  `text-muted`.
- **Accessibility.** Interactive elements carry their state and purpose in ARIA
  attributes (`aria-pressed`, `aria-checked`, `aria-label`, `aria-current`),
  the error banner and sign-in errors use `role="alert"`, loading placeholders
  use `aria-busy`, and a visible focus outline is defined globally.
- **Loading and empty states.** Every view shows a pulsing placeholder or a
  short text while loading, and an explanatory text when there is nothing to
  show.
- **Images.** Images are plain `img` elements pointing at the external image
  hosts. TMDB's host serves posters and logos in fixed sizes, and the lint rule
  that would require the framework's image component is switched off for that
  reason (`eslint.config.mjs`). The address builders are in `src/lib/api.ts`.
- **Icons.** Icons are inline SVG components in `src/components/Icons.tsx`; no
  icon library is used.

## 8.13 Automated testing

The repository has one kind of automated test: an end-to-end suite in `e2e/`,
written with Playwright and run by hand with `npm run test:e2e`. There are no
unit or component tests and nothing runs the suite automatically. How to run it
is in the README; which address it targets is in the
[Deployment View](07-deployment-view.md).

The suite drives the real application in a real browser and replaces only the
services that hold or identify a user:

```mermaid
flowchart LR
  subgraph runner["Playwright test run"]
    specs["Spec files<br/>e2e/*.spec.js"]
    fake["Fake Supabase<br/>e2e/fixtures.js"]
    subgraph chromium["Chromium"]
      ui["Pages, UI Components,<br/>AppProvider, Supabase Client"]
    end
  end
  app["Application under test<br/>Pages and Catalogue API"]
  tmdb["TMDB"]
  supabase["Supabase"]
  youtube["YouTube"]

  specs -- "clicks and reads the page" --> ui
  ui -- "pages, /api/*" --> app
  app -- "live catalogue data" --> tmdb
  ui -- "/auth/v1, /rest/v1" --> fake
  ui -. "never reached" .-> supabase
  ui -. "answered empty" .-> youtube
```

| Part | In a test run |
| --- | --- |
| Pages, UI Components, AppProvider, API Client, Supabase Client | Real, as served by the application under test. The Supabase SDK itself runs unchanged; only its network requests are answered elsewhere. |
| Catalogue API, Catalogue, TMDB Client, TMDB | Real, with live data. Tests refer to long-established titles by their TMDB ids. Where a test depends on which service carries which title, it replaces that one Catalogue API response with a fixed one, because real availability changes from week to week. |
| Supabase (sign-in and database) | Replaced. Every request the browser sends to an address containing `/auth/v1/` or `/rest/v1/` is intercepted and answered by the Fake Supabase, so no account is needed and the real database is never read or written. |
| Google | Not contacted. The fake answers the request that would start the redirect to Google with a placeholder page; the round trip back is not exercised. |
| YouTube | Requests are answered with an empty page. The trailer test checks that the player is asked for only after play is pressed, and from which address. |

The Fake Supabase (`FakeSupabase` in `e2e/fixtures.js`) knows one user and
keeps that user's profile and watchlist in memory. A test can give it a
starting state, tell it to fail the next writes, and inspect both the stored
rows and the requests it received. It reproduces by hand the parts of the
Database Schema the application relies on, such as rejecting a second row for
the same title.

Conventions the spec files follow:

- **One fake per test.** Each test gets its own Fake Supabase and browser
  context, so tests share no state and run in parallel.
- **Through the interface.** Tests sign in through the sign-in form and find
  elements by role, label and visible text, so they are tied to the wording of
  the interface and not to component structure.
- **One file per area.** Sign-in and sign-out, the watchlist, My services,
  Discover and the title page each have a spec file; shared helpers live in
  `e2e/fixtures.js`.

What the suite does not cover:

- Real sign-in: checking a password, the email confirmation, and the Google
  round trip.
- Real persistence, and with it the Database Schema: its constraints and its
  row level security policies are never executed. A change to the schema that
  the fake does not mirror goes unnoticed.
- The server-side failure paths (TMDB unavailable, a failed lookup) and the
  Demo Catalogue, since the application under test runs with live data.
- Browsers other than Chromium. One test checks the watchlist at a phone-sized
  viewport.
- By default, the checked-out code: the suite tests whatever is deployed at the
  target address unless `BASE_URL` points at a locally started copy.

The resulting gaps are assessed in
[Risks and Technical Debt](11-risks-and-technical-debt.md).
