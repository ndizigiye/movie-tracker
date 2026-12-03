# 5. Building Block View

Movie Tracker is a single Next.js application. Its source has three parts:
routes in `src/app/`, React components in `src/components/` and plain modules
in `src/lib/`. The database structure lives beside it in `supabase/migrations/`.

The split that matters most is where each block runs. The user interface,
the session and all watchlist data handling run in the browser and talk to
Supabase directly. The server part of the application does one job: it answers
catalogue questions (titles, streaming services, availability) so that the
TMDB credential never reaches the browser.

## 5.1 Level 1: the whole system

```mermaid
flowchart TB
  subgraph app["src/app (routes)"]
    pages["Pages"]
    capi["Catalogue API"]
  end

  subgraph components["src/components"]
    ui["UI Components"]
    provider["AppProvider"]
  end

  subgraph lib["src/lib"]
    apiclient["API Client"]
    sbclient["Supabase Client"]
    catalogue["Catalogue"]
    tmdbclient["TMDB Client"]
    demo["Demo Catalogue"]
  end

  schema["Database Schema"]

  supabase[("Supabase")]
  tmdb["TMDB API"]
  youtube["YouTube"]
  google["Google"]

  pages --> ui
  pages --> provider
  ui --> provider
  ui --> apiclient
  ui --> sbclient
  provider --> apiclient
  provider --> sbclient
  apiclient -. "HTTP GET /api/..." .-> capi
  capi --> catalogue
  catalogue --> tmdbclient
  catalogue --> demo
  tmdbclient -. "HTTPS" .-> tmdb
  sbclient -. "HTTPS" .-> supabase
  schema -. "defines tables and policies" .-> supabase
  supabase -. "OAuth" .-> google
  ui -. "images" .-> tmdb
  ui -. "images, embedded player" .-> youtube
```

Solid arrows are imports within the application. Dotted arrows cross a network
boundary. Shared Types and helpers are imported by almost every block and are
left out of the diagram to keep it readable.

| Building block | Responsibility | Interface | Location | Runs |
| --- | --- | --- | --- | --- |
| Pages | One entry point per route (`/`, `/discover`, `/services`, `/title/[type]/[id]`). Each page only wraps a view in the sign-in gate. The root layout sets up fonts, global styles and the page frame, and wraps everything in AppProvider. | URL paths | `src/app/**/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css` | Server and browser |
| Catalogue API | Read-only HTTP endpoints for catalogue data. Validates request parameters, calls the Catalogue, and turns a failure of the data source into a 502 response. | `GET /api/providers`, `/api/search`, `/api/discover`, `/api/availability`, `/api/title/[type]/[id]`, all returning JSON | `src/app/api/*/route.ts`, `src/lib/api-params.ts` | Server |
| UI Components | Everything the user sees: the page frame, the sign-in gate and form, one view per route, and the cards, rows and chips the views are built from. | React components | `src/components/` (all files except `AppProvider.tsx`) | Browser |
| AppProvider | Holds the signed-in user, the profile (region and subscribed services), the watchlist and the list of streaming services for the region. Loads them, and writes every change back to Supabase. | React context, read through the `useApp()` hook | `src/components/AppProvider.tsx` | Browser |
| API Client | Calls the Catalogue API from the browser and returns typed results. Also builds the addresses of TMDB images and of YouTube still images, players and watch pages. | `fetchProviders`, `fetchSearch`, `fetchDiscover`, `fetchTitle`, `fetchAvailability`, and URL builders | `src/lib/api.ts` | Browser |
| Supabase Client | Creates the one Supabase client for the browser, or reports that Supabase is not configured. Can also ask the Supabase project whether a sign-in provider such as Google is switched on. | `getSupabase()`, `isSupabaseConfigured`, `isProviderEnabled()` | `src/lib/supabase.ts` | Browser |
| Catalogue | The single place that decides where catalogue data comes from: the TMDB Client when `TMDB_API_KEY` is set, the Demo Catalogue otherwise. | `catalogSource`, `listProviders`, `searchTitles`, `discoverTitles`, `getTitle`, `getAvailability` | `src/lib/catalog.ts` | Server |
| TMDB Client | Calls the TMDB API, caches the answers, and converts TMDB's data into the application's own types. Selects which trailers to show. | `tmdbProviders`, `tmdbSearch`, `tmdbDiscover`, `tmdbTitle`, `tmdbProviderIds` | `src/lib/tmdb.ts` | Server |
| Demo Catalogue | A small built-in set of streaming services and titles, with the same lookups as the TMDB Client. Used while no TMDB credential is configured. | `SAMPLE_PROVIDERS`, `sampleSearch`, `sampleDiscover`, `sampleTitle`, `sampleProviderIds` | `src/lib/sample-data.ts` | Server |
| Shared Types and helpers | The data types every block exchanges (`TitleSummary`, `TitleDetails`, `Provider`, `WatchlistItem`, `Profile`), the key format for a title (`movie:123`), the list of supported regions with the default region, and a hook for loading data in a component. | Type and function exports | `src/lib/types.ts`, `src/lib/regions.ts`, `src/lib/use-loaded.ts` | Server and browser (`use-loaded.ts` browser only) |
| Database Schema | The tables `profiles` and `watchlist_items` in Supabase's Postgres database, each with a row level security policy that limits a user to their own rows. | Tables, reached through the Supabase Client | `supabase/migrations/` | Supabase |

The external systems in the diagram are described in
[Context and Scope](03-context-and-scope.md).

Things to know about the dependencies:

- **The server never touches user data.** No server-side block imports the
  Supabase Client. Reads and writes of `profiles` and `watchlist_items` go from
  AppProvider in the browser straight to Supabase, and the row level security
  policies in the Database Schema are what protect them.
- **The browser never calls TMDB's data API.** All catalogue data comes
  through the Catalogue API. The browser does load poster, backdrop and logo
  images from TMDB's image host, using addresses built by the API Client.
- **Only two components use the Supabase Client:** AppProvider (session and
  data) and `AuthForm` (sign-in, sign-up and Google sign-in). All other
  components get user data from AppProvider.
- **The TMDB Client is server-only by arrangement, not by a guard.** It is
  imported only by the Catalogue, which is imported only by the Catalogue API.
  Nothing in the code would stop a browser component from importing it.
- **`src/lib/regions.ts` is used on both sides:** the Catalogue API uses it to
  normalise the `region` parameter, the UI Components use it for the country
  list and names.

Not building blocks, but part of the repository: the configuration files in
the root (`next.config.ts`, `tsconfig.json`, `eslint.config.mjs`,
`.env.example`), described in [Deployment View](07-deployment-view.md) and
[Architecture Constraints](02-architecture-constraints.md); the end-to-end
suite in `e2e/` with its `playwright.config.js`, described in
[Cross-cutting Concepts](08-crosscutting-concepts.md#813-automated-testing);
and `.claude/skills/update-arc42/`, the tooling that maintains this
documentation.

## 5.2 Level 2: UI Components

```mermaid
flowchart TB
  layout["Root layout"]
  page["Page"]

  subgraph frame["Page frame"]
    header["Header"]
    banner["ErrorBanner"]
    footer["Footer"]
  end

  subgraph gate["Sign-in gate"]
    signedin["SignedIn"]
    authform["AuthForm"]
  end

  subgraph views["Views"]
    watchlist["WatchlistView"]
    discover["DiscoverView"]
    services["ServicesView"]
    titleview["TitleView"]
  end

  subgraph parts["Parts"]
    watchrow["WatchRow"]
    titlecard["TitleCard"]
    trailers["Trailers"]
    small["Poster, ProviderChip, TypeFilter, Icons"]
  end

  layout --> frame
  page --> signedin
  signedin --> authform
  signedin --> views
  watchlist --> watchrow
  discover --> titlecard
  titleview --> trailers
  views --> small
  watchrow --> small
  titlecard --> small
```

| Group | Components | What they do |
| --- | --- | --- |
| Page frame | `Header`, `ErrorBanner`, `Footer` | Rendered by the root layout on every page. `Header` shows navigation and sign-out once a user is signed in. `ErrorBanner` shows the one error message AppProvider holds. `Footer` shows the demo-data notice or the TMDB and JustWatch attribution, depending on the catalogue source. |
| Sign-in gate | `SignedIn`, `AuthForm` | Every page wraps its view in `SignedIn`. It shows a loading placeholder until the session and the user's data are known, the landing text with `AuthForm` when nobody is signed in, and the view otherwise. `AuthForm` handles email and password sign-in and sign-up, and Google sign-in. |
| Views | `WatchlistView` (`/`), `DiscoverView` (`/discover`), `ServicesView` (`/services`), `TitleView` (`/title/[type]/[id]`) | One per route. A view reads user data from AppProvider and fetches the catalogue data it needs through the API Client: availability for the watchlist, search and browse results for Discover, full details for a title. `ServicesView` needs no fetch of its own, because AppProvider already holds the services for the region. |
| Parts | `WatchRow`, `TitleCard`, `Trailers`, `Poster`, `ProviderChip`, `TypeFilter`, `Icons` | Reusable pieces. `WatchRow` and `TitleCard` call AppProvider to add, remove, mark watched or mark as favourite. `Trailers` shows YouTube still images and loads the YouTube player only when the user starts a trailer. |

The split of the watchlist into titles that are ready to watch on the user's
services and titles that are not is made in `WatchlistView`. It combines the
watchlist and subscribed services from AppProvider with the availability
returned by the Catalogue API.

## 5.3 Level 2: AppProvider

AppProvider is the only holder of user state in the application. The root
layout places it around every page, and components reach it with `useApp()`.

| Part | Responsibility |
| --- | --- |
| Session tracking | Subscribes to Supabase's authentication state. Sets the current user, and clears profile and watchlist on sign-out. |
| User data loading | When a user is known, reads their row from `profiles` and their rows from `watchlist_items`. A user without a profile row gets the default profile (default region, no services); the row is created the first time settings are saved. |
| Service list loading | Fetches the streaming services for the profile's region through the API Client, and again whenever the region changes. The answer also tells the application whether it is running on live or demo data. |
| Change operations | `addItem`, `removeItem`, `updateItem` for the watchlist; `toggleProvider`, `setRegion` for the profile; `signOut`. Each shows the change on screen at once and then writes it to Supabase. |
| Write queue | Sends the writes to Supabase one at a time, in order. If a write fails, it reports the error and reloads profile and watchlist from the database. |
| Error state | One error message for the whole application, shown by `ErrorBanner`. |

Two flags tell components how far loading has come: `authReady` (the stored
session has been restored) and `dataReady` (the signed-in user's profile and
watchlist have loaded). How these parts behave over time is shown in the
[Runtime View](06-runtime-view.md); the reasoning behind the write queue is in
[Cross-cutting Concepts](08-crosscutting-concepts.md).

## 5.4 Level 2: the catalogue on the server

The Catalogue API, Catalogue, TMDB Client and Demo Catalogue form a chain: a
route handler parses the request, the Catalogue picks the data source, and one
of the two sources answers.

| Endpoint | Parameters | Returns | Catalogue function |
| --- | --- | --- | --- |
| `GET /api/providers` | `region` | Streaming services offered in the region | `listProviders` |
| `GET /api/search` | `q`, `region` | Titles matching the text, each with the services that stream it | `searchTitles` |
| `GET /api/discover` | `providers` (ids), `type` (`movie`, `tv` or all), `region` | Popular titles that stream on the given services | `discoverTitles` |
| `GET /api/title/[type]/[id]` | `region` | Full details of one title: streaming, rental and purchase offers, trailers, a link to all ways to watch | `getTitle` |
| `GET /api/availability` | `items` (list of `movie:123` keys), `region` | For each title, the ids of the services that stream it | `getAvailability` |

Common to all endpoints:

- Every response also carries `source`, which is `tmdb` or `sample`.
- A missing or malformed `region` falls back to the default region.
- Parameter parsing and the error responses are shared in
  `src/lib/api-params.ts`. The title endpoint answers an invalid type or id
  with a 400 response, and the availability endpoint does the same for a
  request with more than 200 titles. The API Client splits larger watchlists
  into several requests. A failure of the data source gives a 502 response.
- No endpoint checks who is calling. The endpoints return public catalogue
  data only.

| Block | Detail |
| --- | --- |
| Catalogue | Checks for `TMDB_API_KEY` on every call. Returns no results for an empty search. For availability, a title whose lookup failed is left out of the answer, so that the caller can tell "unknown" from "not streaming anywhere". |
| TMDB Client | Accepts either kind of TMDB credential (API key or read access token). Each exported lookup is cached on the server; see [Cross-cutting Concepts](08-crosscutting-concepts.md). Counts a service as streaming a title when the title is included in a subscription, free, or free with advertising. Search and discover results get their availability from one extra TMDB request per title. |
| Demo Catalogue | Uses real TMDB ids, so a watchlist built on demo data keeps working after the switch to live data. Which service carries which title is illustrative. It has no artwork, trailers, or rental and purchase offers, and it ignores the region. |

## 5.5 Level 2: Database Schema

A single migration in `supabase/migrations/` creates everything.

| Table | Holds | Key | Access |
| --- | --- | --- | --- |
| `profiles` | Per user: region and the ids of the subscribed streaming services | The user's id from Supabase authentication | Signed-in users, own row only |
| `watchlist_items` | One row per title on a user's watchlist: TMDB id, type (movie or series), title, year, poster path, status (`to_watch` or `watched`), favourite flag, and when it was added and watched | Generated id; one row per user, type and TMDB id | Signed-in users, own rows only |

Both tables delete a user's rows when the user is deleted. The watchlist
stores a copy of each title's name, year and poster path, so showing the
list needs no catalogue request. The domain model is described in
[Cross-cutting Concepts](08-crosscutting-concepts.md).
