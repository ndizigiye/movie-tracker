# 11. Risks and Technical Debt

The source contains no `TODO`, `FIXME` or `HACK` markers, so nothing below was
recorded by the authors as known debt. Every item is derived from what the
repository contains or lacks, with the location of the evidence. The order and
the priority labels are an assessment made from that evidence.

> **Open question:** Do the priorities below match how the owner sees them, and
> are any of these items accepted on purpose (for example because the app is
> meant for a small, known group of users)?

| # | Item | Kind | Priority |
| --- | --- | --- | --- |
| 1 | [Catalogue API is open to anyone and not rate limited](#1-catalogue-api-is-open-to-anyone-and-not-rate-limited) | Risk | High |
| 2 | [The environment cannot be reproduced from the repository](#2-the-environment-cannot-be-reproduced-from-the-repository) | Risk | High |
| 3 | [Automated tests cover the browser flows only, and nothing runs them](#3-automated-tests-cover-the-browser-flows-only-and-nothing-runs-them) | Debt | Medium |
| 4 | [TMDB is the only live data source, and its failures are partly hidden](#4-tmdb-is-the-only-live-data-source-and-its-failures-are-partly-hidden) | Risk | Medium |
| 5 | [Row level security is the only access control](#5-row-level-security-is-the-only-access-control) | Risk | Medium |
| 6 | [New framework features and an undeclared Node.js version](#6-new-framework-features-and-an-undeclared-nodejs-version) | Risk | Medium |
| 7 | [Account lifecycle gaps](#7-account-lifecycle-gaps) | Debt | Medium |
| 8 | [Watchlist rows keep a copy of title data that is never refreshed](#8-watchlist-rows-keep-a-copy-of-title-data-that-is-never-refreshed) | Debt | Low |
| 9 | [Account data is read once per sign-in](#9-account-data-is-read-once-per-sign-in) | Debt | Low |
| 10 | [The browser contacts third parties directly](#10-the-browser-contacts-third-parties-directly) | Risk | Low |
| 11 | [Server failures are only written to the console](#11-server-failures-are-only-written-to-the-console) | Debt | Low |
| 12 | [Smaller items](#12-smaller-items) | Debt | Low |

## 1. Catalogue API is open to anyone and not rate limited

**Evidence.** None of the Catalogue API routes (`src/app/api/*/route.ts`)
checks who is calling. The session exists only in the browser (AppProvider,
Supabase Client); the server never sees it, and the sign-in gate
(`src/components/SignedIn.tsx`) only hides the Pages. There is no request
throttling anywhere in the repository. Each request fans out to TMDB through
the TMDB Client (`src/lib/tmdb.ts`), with all lookups started at once:

| Route | Upstream requests on a cold cache |
| --- | --- |
| `/api/availability` | one per title, up to 200 titles per request |
| `/api/discover` | two list requests, then one per title for up to 40 titles |
| `/api/search` | one search request, then one per movie or series in the result |

Search results are cached per query string, and the query is free text, so
every distinct query is a new cached call and new upstream requests.

**Consequence.** Anyone who can reach the deployed app can use it as a proxy to
TMDB on the operator's API key, and can exhaust that key's allowance. Signed-in
users then see "The movie catalogue is unavailable right now" or missing
availability.

**Mitigation.** In place: input limits in `src/lib/api-params.ts` and the routes
(query cut to 100 characters, 200 titles, 50 provider ids, numeric ids only,
region reduced to two letters), and caching of TMDB results for hours or days.
Not in place: verifying the Supabase session on the server, rate limiting, or a
cap on concurrent upstream requests.

## 2. The environment cannot be reproduced from the repository

**Evidence.** A working installation depends on steps that exist only as prose
in the README or not at all:

- The Database Schema is one SQL file in `supabase/migrations/`. There is no
  Supabase project configuration and no script that applies it; the README
  does not say how it is applied.
- Sign-up and Google sign-in depend on settings in the Supabase dashboard
  (Site URL, redirect URLs, email confirmation or custom SMTP, the Google
  provider) and on an OAuth client in the Google Cloud console.
- No hosting, container or pipeline configuration exists. See
  [Deployment View](07-deployment-view.md).

**Consequence.** A second environment (staging, a restore after loss of the
Supabase project) has to be rebuilt by hand, and nothing detects drift between
the migration file and the real database. A missed dashboard setting shows up
only as sign-ups or Google sign-ins that fail for real users.

**Mitigation.** In place: the README lists the settings, and
`isProviderEnabled` in `src/lib/supabase.ts` turns a disabled Google provider
into a readable message.

> **Open question:** How is the migration applied to the Supabase project, and
> is the live schema known to match `supabase/migrations/`?

## 3. Automated tests cover the browser flows only, and nothing runs them

**Evidence.** The only automated tests are the end-to-end suite in `e2e/`,
described in
[Cross-cutting Concepts](08-crosscutting-concepts.md#813-automated-testing).
There is no CI configuration: the suite, `npm run lint` and `npm run build`
are all run by hand. There are no unit tests. The suite answers every Supabase
request from a fake kept in `e2e/fixtures.js`, uses live TMDB data, and
targets the deployed site unless told otherwise (`playwright.config.js`).

**Consequence.**

- A regression is caught only when someone runs the suite. With the default
  target that is after the change has been deployed, because the suite tests
  the deployed build and not the checkout.
- Real sign-in, the Database Schema and its row level security policies
  (item 5) are outside the suite. The fake repeats by hand what the schema
  does, so the two can drift apart and a test can pass on behaviour the real
  database does not have.
- The catalogue is live, so a test can fail because TMDB is unavailable or its
  data has changed, not because the code has. A run against the deployed site
  also spends that site's TMDB allowance (item 1).
- Some of the logic with the least visibility when it breaks has no direct
  test: the ordering of the write queue in `src/components/AppProvider.tsx`
  (only its rollback after a failed write is exercised), trailer selection
  and response mapping in `src/lib/tmdb.ts`, request parsing in
  `src/lib/api-params.ts`, the handling of TMDB failures, and the Demo
  Catalogue.

**Mitigation.** In place: TypeScript runs in `strict` mode (`tsconfig.json`).
The suite covers the main flows of all four pages, including the split into
"ready to watch" and "not on your services" and the rollback of a failed
write, and fixes the availability answer where a test depends on it.
`playwright.config.js` already carries settings for a CI run (retries, a
report), although no pipeline exists. Not in place: a pipeline that runs lint,
build and the suite against a build of the change; unit tests for the pure
functions (`src/lib/api-params.ts`, `src/lib/regions.ts`,
`src/lib/sample-data.ts`), which need neither a browser nor a network; and any
test of the policies against a real database.

## 4. TMDB is the only live data source, and its failures are partly hidden

**Evidence.** With `TMDB_API_KEY` set, every title, poster path, trailer and
availability answer comes from TMDB (`src/lib/tmdb.ts`); availability
originates from JustWatch. The client makes one attempt per request, with no
retry, back-off or timeout. A failed lookup is handled in three different ways:

- A whole route fails with HTTP 502 (`respond` in `src/lib/api-params.ts`).
- In search and discover, a failed per-title availability lookup becomes an
  empty list (`withProviders`), which the interface shows as "Not streaming".
  Both functions are themselves cached for hours, so a result built during a
  partial outage may be kept with those empty lists. This follows from the
  code structure; it could not be checked against the framework in this
  checkout.
- For the watchlist, the Catalogue leaves a failed title out of the answer so
  that "unknown" differs from "not streaming" (`getAvailability` in
  `src/lib/catalog.ts`), but `src/components/WatchlistView.tsx` then places
  that title under "Not on your services".

**Consequence.** During TMDB errors or rate limiting, the app can tell a user
that a title is not on their services when it is. That is the one answer the
product exists to give. A change to TMDB's terms, pricing or watch-provider
data would remove the core feature.

**Mitigation.** In place: caching reduces how often TMDB is called; one failed
title does not empty a list; the Footer credits TMDB and JustWatch. The Demo
Catalogue is not a fallback: it is used only when no key is configured.

> **Open question:** Have TMDB's API terms (attribution, caching, permitted
> use) and the JustWatch attribution requirement been checked against what the
> app does: a text notice in `src/components/Footer.tsx` and server-side
> caching for hours to days?

## 5. Row level security is the only access control

**Evidence.** The browser talks to Supabase directly with a publishable key
that is public by design (`.env.example`, `src/lib/supabase.ts`). No server
code sits between the browser and the database. The two policies in
`supabase/migrations/` are the whole of the authorisation logic.

**Consequence.** A mistake in a policy, or a table added later without row
level security and a policy, exposes data to every holder of the public key,
and no application code would catch it. Nothing tests the policies (item 3).

**Mitigation.** In place: both tables have row level security enabled with an
owner-only policy for all operations, limited to authenticated users.

## 6. New framework features and an undeclared Node.js version

**Evidence.**

- All TMDB caching relies on the `"use cache"` directive and `cacheLife`
  (`src/lib/tmdb.ts`) with `cacheComponents` and `partialPrefetching` switched
  on in `next.config.ts`. `AGENTS.md` warns that this Next.js version has
  breaking changes compared with earlier ones.
- Where cached results are stored, and whether instances share them, depends
  on the host, which the repository does not define.
- `package.json` declares no `engines` and there is no Node version file. In
  `package-lock.json`, `@supabase/supabase-js` 2.120.0 requires Node 22 or
  later while `next` 16.5.0 accepts Node 20.9 or later, and `@types/node` is
  on major version 20.

**Consequence.** Contributors and coding agents working from older Next.js
habits can introduce code that builds but caches or renders differently than
intended. A host or developer machine on Node 20 satisfies Next.js but not the
Supabase client.

**Mitigation.** In place: `next`, `react`, `react-dom` and `tailwindcss` are
pinned to exact versions and a lockfile is committed; `AGENTS.md` directs
agents to the documentation shipped with the installed version. Evident fix
for the Node version: declare `engines` in `package.json`.

## 7. Account lifecycle gaps

**Evidence.** `src/components/AuthForm.tsx` offers sign-in, sign-up and
"Continue with Google", and AppProvider offers sign-out. No other account
function is called anywhere in `src/`:

- There is no password reset.
- There is no way to delete an account or export its data from the app. The
  schema would cascade the deletion (`on delete cascade` on both tables), but
  only an administrator can trigger it in Supabase.
- The README describes a trade-off for sign-up email: configure custom SMTP,
  or turn off email confirmation, which lets people register an address they
  do not own.

**Consequence.** A user who forgets their password is locked out unless they
can sign in with Google on the same address. Deletion requests need manual
work by whoever administers the Supabase project.

> **Open question:** Is email confirmation switched on in the live Supabase
> project? If it is off, what happens when someone registers another person's
> address with a password and the real owner later signs in with Google, given
> that the README says both land in the same account?

## 8. Watchlist rows keep a copy of title data that is never refreshed

**Evidence.** Adding a title writes its name, year and poster path into
`watchlist_items` (`addItem` in `src/components/AppProvider.tsx`). Later
updates send only status, favourite flag and watched time.

**Consequence.** If TMDB replaces a poster or corrects a title, the watchlist
keeps the old value, and a removed poster path becomes a broken image. Titles
added while the Demo Catalogue was active have no poster path and stay without
artwork on the watchlist after the switch to live data, although the README
says such a watchlist carries over.

**Mitigation.** In place: the title page always loads current data from the
Catalogue API, and `src/components/Poster.tsx` draws a placeholder when the
path is empty.

## 9. Account data is read once per sign-in

**Evidence.** AppProvider loads the profile and the whole watchlist when the
signed-in user changes, and again only after a failed write. There is no
refresh on focus, no polling and no subscription to changes.

**Consequence.**

- A change made on another device appears only after a page reload.
- If the first load fails, the user sees an error banner above a loading
  placeholder that never resolves (`src/components/SignedIn.tsx`); only a
  reload retries.
- The watchlist is fetched without paging, and availability is requested for
  every to-watch title whenever the list changes. Both grow with list size.

**Mitigation.** In place: writes are queued one at a time and the screen is
reset from the database when one fails; a duplicate insert from another device
is treated as success.

## 10. The browser contacts third parties directly

**Evidence.** Posters, backdrops and service logos load from TMDB's image
host, and trailer still images from a YouTube image host, as soon as the page
shows them (URL builders in `src/lib/api.ts`). The repository contains no
privacy notice and no consent step.

**Consequence.** Visitors' IP addresses reach TMDB and Google without the
visitor being told. Whether that matters depends on who uses the app and
where; the default country is the Netherlands (`src/lib/regions.ts`).

**Mitigation.** In place: the YouTube player itself loads only after the
visitor presses play, from YouTube's no-cookie domain
(`src/components/Trailers.tsx`). The TMDB API key never reaches the browser.

> **Open question:** Is the app offered to people beyond the owner's
> household, and does it therefore need a privacy notice?

## 11. Server failures are only written to the console

**Evidence.** The single logging call in the codebase is `console.error` in
`respond` (`src/lib/api-params.ts`). Errors in the browser are shown to the
user (`src/components/ErrorBanner.tsx`) and recorded nowhere. There is no
error tracking, metrics or health endpoint.

**Consequence.** An operator learns about TMDB failures, exhausted quota or
failing database writes only from the host's logs or from users.

## 12. Smaller items

- **Message from the address bar is shown on the sign-in form.**
  `redirectError` in `src/components/AuthForm.tsx` displays the
  `error_description` parameter of any URL as an error. It is rendered as
  plain text, so it cannot inject markup, but a crafted link can make the
  sign-in screen show text chosen by someone else.
- **Sign-in provider check bypasses the Supabase library.** `isProviderEnabled`
  in `src/lib/supabase.ts` calls an auth settings endpoint directly and
  answers "enabled" on any failure. If the endpoint changes, the check
  silently stops protecting visitors from the auth server's raw error page.
- **"Not found" is detected by matching error text.** `tmdbTitle` recognises a
  missing title by looking for `" 404 "` in the message built a few lines
  above in `src/lib/tmdb.ts`; rewording that message breaks it.
- **Paired limits in two files.** The browser sends availability requests in
  chunks of 150 (`src/lib/api.ts`) against a server limit of 200
  (`src/app/api/availability/route.ts`); the two numbers are not shared.
- **No response security headers are configured.** `next.config.ts` sets none
  and there is no request middleware, so any content security policy would
  have to come from the host.
- **Catalogue text is English only.** The TMDB Client requests `en-US`
  regardless of the user's country.
- **The TMDB Client is kept on the server by convention only.**
  `src/lib/tmdb.ts` reads `TMDB_API_KEY` and is imported only by
  `src/lib/catalog.ts`, which only the Catalogue API routes import. Nothing
  enforces this: there is no `server-only` guard and no lint rule, so an
  import from a client component would not be stopped by the build setup in
  this repository.
- **No licence file.** `package.json` marks the package as private and the
  repository contains no licence, so the terms under which the code may be
  shared are undefined. See
  [Architecture Constraints](02-architecture-constraints.md).
- **Pending changes exist only in the browser tab.** The write queue in
  `src/components/AppProvider.tsx` is an in-memory promise chain. A change the
  user has already seen on screen is lost if the tab closes before its write
  is sent, and the order of writes is kept within one tab only, not between
  tabs or devices.
