# 9. Architecture Decisions

No decision records were kept while the system was built. The records below
were reconstructed from the code, the commit messages and the README. Each one
names its source, so the reasoning can be checked. *Accepted* means the code
implements the decision as described. Where the reason for a decision is not
written down anywhere, the record says so instead of guessing.

This section is a history: when the code moves away from a decision, its record
stays, its status becomes *superseded*, and a new record is added.

| No. | Decision | Status |
| --- | --- | --- |
| [ADR-1](#adr-1-supabase-from-the-browser-with-row-level-security-as-the-access-boundary) | Supabase from the browser, with row level security as the access boundary | Accepted |
| [ADR-2](#adr-2-tmdb-as-the-only-catalogue-source-reached-through-a-server-side-catalogue-api) | TMDB as the only catalogue source, reached through a server-side Catalogue API | Accepted |
| [ADR-3](#adr-3-built-in-demo-catalogue-when-no-tmdb-key-is-configured) | Built-in Demo Catalogue when no TMDB key is configured | Accepted |
| [ADR-4](#adr-4-cache-tmdb-responses-on-the-server) | Cache TMDB responses on the server | Accepted |
| [ADR-5](#adr-5-availability-is-looked-up-on-demand-and-never-stored) | Availability is looked up on demand and never stored | Accepted |
| [ADR-6](#adr-6-watchlist-rows-carry-a-copy-of-the-title-identified-by-tmdb-id) | Watchlist rows carry a copy of the title, identified by TMDB id | Accepted |
| [ADR-7](#adr-7-changes-show-immediately-and-are-written-one-at-a-time) | Changes show immediately and are written one at a time | Accepted |
| [ADR-8](#adr-8-artwork-comes-straight-from-tmdbs-image-cdn) | Artwork comes straight from TMDB's image CDN | Accepted |
| [ADR-9](#adr-9-google-sign-in-through-supabase) | Google sign-in through Supabase | Accepted |
| [ADR-10](#adr-10-youtube-trailers-that-load-only-on-play) | YouTube trailers that load only on play | Accepted |
| [ADR-11](#adr-11-end-to-end-tests-against-the-running-application-with-supabase-faked-in-the-browser) | End-to-end tests against the running application, with Supabase faked in the browser | Accepted |

ADR-1 to ADR-8 date from the commit that built the application (`13bd7b5`).
ADR-9 and ADR-10 came with later features, ADR-11 with the end-to-end suite.

## ADR-1: Supabase from the browser, with row level security as the access boundary

**Status:** Accepted

**Context.** Every user signs in and has their own watchlist and settings,
available on all their devices (README, "Accounts").

**Decision.** Supabase provides sign-in and the Postgres database. The
application talks to it only from the browser, through the Supabase Client
(`src/lib/supabase.ts`) and a publishable key. The tables `profiles` and
`watchlist_items` each have one row level security policy that lets a signed-in
user read and write only their own rows (`supabase/migrations/`). The comment
in `.env.example` states the reasoning: both Supabase values "are meant to be
public: they ship to the browser, and row level security protects the data".

**Consequences.**

- The application has no server-side code for accounts or the watchlist, and
  holds no Supabase secret.
- The session exists only in the browser. Pages and the Catalogue API never
  learn who the user is. The Pages are therefore thin shells: each wraps a
  client-side view in `SignedIn` (`src/components/SignedIn.tsx`), which shows
  the sign-in form until the AppProvider has a session and the user's data.
- The Catalogue API cannot check sign-in and answers anyone
  (see [Risks and Technical Debt](11-risks-and-technical-debt.md)).
- The row level security policies are the only thing between one user's data
  and another's. Every new table needs its own policy.
- Sign-up e-mail, redirect addresses and sign-in providers are configured in
  the Supabase dashboard, not in this repository (README, "Supabase").

**Source:** commit `13bd7b5`, `.env.example`, `src/lib/supabase.ts`,
`supabase/migrations/`. Why Supabase was chosen over other services is not
recorded.

## ADR-2: TMDB as the only catalogue source, reached through a server-side Catalogue API

**Status:** Accepted

**Context.** The application needs titles, artwork, trailers and, above all,
which streaming service carries which title in which country. TMDB offers all
of these through one API; its availability data is supplied by JustWatch
(README, "Stack"). The TMDB API needs a key.

**Decision.** TMDB is the only source of catalogue data. The key
(`TMDB_API_KEY`) is read only on the server, by the TMDB Client
(`src/lib/tmdb.ts`). The browser calls this application's own Catalogue API
(`src/app/api/*/route.ts`) through the API Client (`src/lib/api.ts`), and the
Catalogue API calls TMDB. The README gives the reason: "The key stays on the
server".

**Consequences.**

- The Catalogue API returns the application's own types
  (`src/lib/types.ts`), so the browser does not depend on TMDB's response
  format.
- The whole catalogue depends on one external provider and its terms. With
  live data, the Footer (`src/components/Footer.tsx`) carries a TMDB notice
  and names JustWatch as the source of availability; the README carries the
  TMDB notice as well.
- TMDB ids identify titles everywhere, including in the database (ADR-6).
- Nothing enforces that `src/lib/tmdb.ts` stays out of browser code; it is
  server-only because only the Catalogue (`src/lib/catalog.ts`) imports it.
- The browser still contacts TMDB directly for images (ADR-8).

**Source:** commit `13bd7b5`, README ("Movie data"), `src/lib/tmdb.ts`.

## ADR-3: Built-in Demo Catalogue when no TMDB key is configured

**Status:** Accepted

**Context.** `TMDB_API_KEY` is optional (`.env.example`). Without it the
application would have no catalogue.

**Decision.** The Catalogue (`src/lib/catalog.ts`) checks on every call
whether `TMDB_API_KEY` is set. With a key it uses the TMDB Client, without one
the Demo Catalogue (`src/lib/sample-data.ts`), a fixed set of titles and
streaming services compiled into the application. The demo titles carry their
real TMDB ids, "so a watchlist built in demo mode carries over" once a key is
added (README).

**Consequences.**

- The application runs with only the two Supabase variables set.
- Each Catalogue API response states its source (`sample` or `tmdb`). The
  Footer uses it to tell the user that demo data is illustrative.
- Demo availability is invented and not maintained, and demo titles have no
  artwork and no trailers.
- Every Catalogue function exists twice, once per source, and both must
  return the same types.

**Source:** commit `13bd7b5`, README ("Movie data"), `src/lib/catalog.ts`,
`src/lib/sample-data.ts`.

## ADR-4: Cache TMDB responses on the server

**Status:** Accepted

**Context.** One screen can need many TMDB requests: search and discover look
up the availability of every title in the result, and the watchlist asks for
the availability of every title still to watch.

**Decision.** `next.config.ts` turns on `cacheComponents`. Every exported
function of the TMDB Client is marked `"use cache"` and sets a lifetime with
`cacheLife`: `"days"` for the list of streaming services in a country,
`"hours"` for search, discover, title details and availability per title.

**Consequences.**

- Availability and title details shown to the user can be as old as the cache
  lifetime.
- Callers have to pass arguments in a stable form. The Catalogue sorts and
  de-duplicates service ids before calling discover, "so the same set of
  services always hits the same cache entry" (comment in
  `src/lib/catalog.ts`).
- The title page wraps its view in `Suspense`, because the title id "comes
  from the URL, which is only known per request" (comment in
  `src/app/title/[type]/[id]/page.tsx`). The other pages have no such
  boundary. That `cacheComponents` is what requires it is likely but could
  not be confirmed: the framework's documentation is not installed in the
  checkout this record was written from.
- Where the cache is kept, and whether it is shared between server instances,
  depends on the host (see [Deployment View](07-deployment-view.md)).

**Source:** commit `13bd7b5`, `next.config.ts`, `src/lib/tmdb.ts`. The reason
(response time, TMDB's request limits, or both) is not recorded, and neither is
the reason for the chosen lifetimes. `next.config.ts` also sets
`partialPrefetching`; why is not recorded either.

## ADR-5: Availability is looked up on demand and never stored

**Status:** Accepted

**Context.** The core feature is the split of the watchlist into titles that
are streaming on the user's services and titles that are not. The answer
depends on the title, the user's country and the user's services.

**Decision.** The database stores only the user's side: country and service
ids in `profiles`, titles in `watchlist_items`. Which services carry a title
is never stored. The watchlist view asks the Catalogue API
(`/api/availability`) for the services of all titles still to watch, and the
browser compares the answer with the user's services
(`src/components/WatchlistView.tsx`).

**Consequences.**

- The list reflects TMDB's current data, limited only by the cache (ADR-4),
  and needs no background job to stay up to date.
- Opening the watchlist costs one availability lookup per title on the server
  when the cache is cold. The Catalogue API accepts at most 200 titles per
  request, and the API Client splits longer lists.
- A title whose lookup fails is left out of the answer, so the browser can
  tell "unknown" from "not streaming anywhere" (`src/lib/catalog.ts`).
- The split cannot be queried in the database, for example to notify a user
  when a title arrives on one of their services.

**Source:** commit `13bd7b5`, `src/lib/catalog.ts`,
`src/components/WatchlistView.tsx`. The reason is not recorded.

## ADR-6: Watchlist rows carry a copy of the title, identified by TMDB id

**Status:** Accepted

**Context.** The watchlist has to show each title's name, year and poster.
The catalogue lives at TMDB, not in the database (ADR-2).

**Decision.** A row in `watchlist_items` identifies its title by `tmdb_id`
and `media_type`, unique per user, and stores a copy of the title's name, year
and poster path, taken when the user adds it.

**Consequences.**

- The watchlist renders from the database alone; only availability needs the
  Catalogue API.
- The copy is not refreshed. If TMDB changes a title's name or poster, the
  watchlist keeps the old one.
- The stored data is tied to TMDB's ids. Changing the catalogue provider
  would mean mapping every stored row.

**Source:** commit `13bd7b5`, `supabase/migrations/`,
`src/components/AppProvider.tsx`. The reason is not recorded.

## ADR-7: Changes show immediately and are written one at a time

**Status:** Accepted

**Context.** Users add titles, mark them watched, set favourites and tick
services in quick succession. Each change is a separate request from the
browser to Supabase (ADR-1). Two requests in flight at once "can be committed
in either order, which would let an older change overwrite a newer one"
(comment in `src/components/AppProvider.tsx`).

**Decision.** The AppProvider holds session, profile and watchlist as React
state for the whole application. A change is applied to that state at once
and then queued; the queue sends one write to Supabase at a time. An update
sends only the columns that changed. If a write fails, the AppProvider shows
an error and reloads profile and watchlist from the database.

**Consequences.**

- The interface responds without waiting for the network, and rapid changes
  reach the database in the order the user made them.
- For a moment the screen can show a change that is later rolled back.
- The order is guaranteed within one browser tab only. Changes made on
  another device appear after the data is loaded again; there is no live
  synchronisation. Adding a title that another device already added is
  treated as success.
- All components read and change user data through the AppProvider, never
  through the Supabase Client directly. The only other user of the Supabase
  Client is the sign-in form.

**Source:** commit `13bd7b5` ("Account writes are sent one at a time so that
rapid changes cannot be committed out of order"),
`src/components/AppProvider.tsx`.

## ADR-8: Artwork comes straight from TMDB's image CDN

**Status:** Accepted

**Context.** Posters, backdrops and service logos are files on TMDB's image
CDN, which offers each of them in fixed sizes.

**Decision.** The browser loads artwork directly from the CDN with plain
`<img>` elements, using URLs built in the API Client (`src/lib/api.ts`). The
Next.js image optimiser is not used, and its lint rule is switched off. The
reason is in `eslint.config.mjs`: the images "are served pre-sized by TMDB's
image CDN, so they do not need to go through the Next.js image optimizer".

**Consequences.**

- The host does no image processing and needs no image configuration.
- The user's browser makes requests to TMDB, unlike catalogue data, which
  passes through the Catalogue API (ADR-2).
- The image sizes in use are TMDB's size names, fixed in `src/lib/api.ts`.

**Source:** commit `13bd7b5`, `eslint.config.mjs`, `src/lib/api.ts`.

## ADR-9: Google sign-in through Supabase

**Status:** Accepted

**Context.** Sign-in was e-mail and password only. Issue #2 asked for sign-in
with a Google account.

**Decision.** The sign-in form (`src/components/AuthForm.tsx`) starts
Supabase's Google OAuth flow and asks to return to the page the visitor was
on. The application holds no Google credentials: the OAuth client id and
secret are entered in the Supabase dashboard. Before starting the flow, the
form asks the Supabase project whether the Google provider is enabled, and
says so if it is not, "instead of stranding the visitor on the auth server's
raw error page" (commit message). The form always requests Google's account
chooser, because "households share a browser" (code comment).

**Consequences.**

- Google is involved only through Supabase; the code contains no Google SDK.
- Google sign-in depends on configuration outside the repository: an OAuth
  client in the Google Cloud console, the provider setting in Supabase, and
  the list of allowed redirect addresses (README, "Google sign-in").
- A sign-in that returns with an error shows the reason on the form.
- According to the README, a Google account with the same address as an
  existing e-mail-and-password account lands in that account.
- The provider check uses the Supabase project's public settings address
  (`/auth/v1/settings`) directly rather than the Supabase library. If the
  check itself fails, the form proceeds as if Google were enabled.

**Source:** commit `609a7b8` (closes #2), `src/components/AuthForm.tsx`,
`src/lib/supabase.ts`, README.

## ADR-10: YouTube trailers that load only on play

**Status:** Accepted

**Context.** Issue #7 asked for trailers on the title page. TMDB lists the
videos of a title, hosted on YouTube.

**Decision.** The TMDB Client picks up to four YouTube trailers per title,
or teasers when the title has no full trailer, and accepts a video id only if
it has the shape of a YouTube id, because the id ends up in an embed address.
The title page (`src/components/Trailers.tsx`) shows a still image and loads
YouTube's player only when the visitor presses play. The player is loaded
from YouTube's no-cookie domain, "which sets no cookies until playback starts"
(comment in `src/lib/api.ts`).

**Consequences.**

- YouTube becomes an external system that the user's browser contacts
  directly.
- For a title with trailers, showing the title page already fetches the still
  image from YouTube's image host; the player follows only on play.
- Trailers exist only with live TMDB data. The Demo Catalogue has none, and a
  title without trailers shows no trailer section.

**Source:** commit `df3205c` (closes #7), `src/lib/tmdb.ts`,
`src/components/Trailers.tsx`, `src/lib/api.ts`.

## ADR-11: End-to-end tests against the running application, with Supabase faked in the browser

**Status:** Accepted

**Context.** The repository had no automated tests. Every page is behind
sign-in, and user data goes from the browser straight to Supabase (ADR-1), so
a test that uses the real service needs an account and writes to a real
database.

**Decision.** A Playwright suite in `e2e/` drives the application in a
browser. Inside that browser every request to Supabase is answered by an
in-memory fake, "so the tests need no account and never write to the real
database" (commit message). The Catalogue API and TMDB behind it stay real;
tests that depend on which service carries which title replace that one
answer: "Real availability changes from week to week" (`e2e/fixtures.js`).
The suite runs against the deployed site unless
`BASE_URL` names another address.

**Consequences.**

- The suite needs no test account, no secrets and no clean-up, and its tests
  run in parallel without affecting each other.
- The access boundary of ADR-1, the row level security policies, is outside
  the suite, and so is real sign-in.
- The fake has to be kept in step with the Database Schema by hand.
- The tests depend on live TMDB data and on the target running in live mode.
- By default the suite tests what is deployed, not the checkout.

How the suite is built is described in
[Cross-cutting Concepts](08-crosscutting-concepts.md#813-automated-testing);
the gaps are assessed in
[Risks and Technical Debt](11-risks-and-technical-debt.md).

**Source:** commit `e0adc3e`, `playwright.config.js`, `e2e/fixtures.js`,
README ("End-to-end tests").

## Open questions

> **Open question:** Why Next.js and Supabase? The framework and the backend
> service are the two choices that are hardest to reverse, and neither the
> README nor the commit history says what they were chosen over.

> **Open question:** What is the TMDB cache for (response time, TMDB's request
> limits, or both), and how stale may availability be? ADR-4 records the
> lifetimes in the code but not the requirement behind them.

> **Open question:** Why is `partialPrefetching` turned on in `next.config.ts`,
> and is `cacheComponents` the reason the title page needs its `Suspense`
> boundary (ADR-4)?

> **Open question:** Are ADR-5 and ADR-6 deliberate choices (availability never
> stored; a copy of the title in each watchlist row) or simply the first
> implementation? Their reasons are not recorded.

> **Open question:** Why does the end-to-end suite (ADR-11) target the
> deployed site by default instead of starting the application from the
> checkout, and is it meant to run in a pipeline? `playwright.config.js`
> carries settings for a CI run, but no pipeline exists.
