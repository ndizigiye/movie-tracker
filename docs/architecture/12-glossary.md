# 12. Glossary

Domain and technical terms used in Movie Tracker and in this documentation.
Building block names are the ones used in the
[Building Block View](05-building-block-view.md); external systems are
described in [Context and Scope](03-context-and-scope.md).

The interface and the code do not always use the same word for a concept. The
table lists the main term and gives the other spellings in the last column.
Prose and interface use British spelling (catalogue, favourite); file and type
names for the catalogue use the American one (`catalog.ts`, `CatalogSource`).

| Term | Definition | In code and interface |
| --- | --- | --- |
| API Client | Browser-side module that calls the Catalogue API and builds the addresses of artwork and trailers. | `src/lib/api.ts` |
| App Router | The Next.js routing convention this repository uses: folders under `src/app` are routes, a `page.tsx` is a page, a `route.ts` is an API handler, and `layout.tsx` wraps every page. | `src/app/` |
| Application host | The machine or platform that runs the Next.js server: Pages, Catalogue API, Catalogue, TMDB Client and Demo Catalogue. The repository does not define one; see the [Deployment View](07-deployment-view.md). | No name in code |
| AppProvider | React context that holds the session, the profile, the watchlist and the region's streaming services in the browser. Views read and change that state through it; it shows each change immediately and then writes it to Supabase. | `src/components/AppProvider.tsx`, hook `useApp()` |
| Artwork | Posters, backdrops and streaming service logos. The browser loads them from TMDB's image host using a path stored with the title. The Demo Catalogue has none, so a coloured placeholder is drawn instead. | `posterPath`, `backdropPath`, `logoPath`; `src/components/Poster.tsx` |
| Availability | For a title in a region, the ids of the streaming services on which it is streamable. A title whose lookup failed has no entry, which means "unknown" and is distinct from an empty list ("not streaming anywhere"). | `getAvailability` in `src/lib/catalog.ts`; `/api/availability`; `providerIds` on a title |
| Catalogue | The set of titles and streaming services the application can show, and the server-side building block that serves it by choosing between live TMDB data and the Demo Catalogue. | `src/lib/catalog.ts` |
| Catalogue API | The application's own HTTP endpoints for catalogue data: providers, search, discover, title and availability. The browser calls only these, never TMDB's API. Every response names the catalogue source. | `src/app/api/*/route.ts`; shared request parsing and error responses in `src/lib/api-params.ts` |
| Catalogue source | Where catalogue data comes from: the Demo Catalogue, or live TMDB data. Decided on the server by whether `TMDB_API_KEY` is set. The footer shows a different notice for each. | `CatalogSource`: `"sample"` or `"tmdb"`; field `source` |
| Database Schema | The tables `profiles` and `watchlist_items` in Supabase's Postgres database, with their row level security policies. | `supabase/migrations/` |
| Demo Catalogue | A small built-in set of titles and streaming services used when no TMDB key is configured. It has no artwork or trailers, it ignores the region, and which service carries which title is illustrative. Titles carry real TMDB ids, so a watchlist built on it remains valid with live data. | `src/lib/sample-data.ts`; called "sample" in code |
| Discover | The page for finding titles to add. With a search term it searches the whole catalogue; without one it browses popular titles, optionally limited to the user's streaming services. The Catalogue API endpoint named `discover` covers only the browsing half; searching uses `search`. | Route `/discover`; `src/components/DiscoverView.tsx`; "Only on my services", "Popular on your services", "Popular right now" |
| Favourite | A flag on a watchlist item that is still to watch. Favourites are listed first. | Column `favourite`; star button |
| Google sign-in | Signing in with a Google account instead of email and password. The browser is sent to Google through Supabase and returns signed in. The sign-in form first asks the Supabase project whether Google is switched on. | "Continue with Google"; `src/components/AuthForm.tsx`; `isProviderEnabled` in `src/lib/supabase.ts` |
| JustWatch | The company that supplies TMDB with streaming availability data. Movie Tracker has no connection to it; it is credited in the footer when the catalogue source is TMDB. | `src/components/Footer.tsx` |
| Media type | Whether a title is a movie or a series. Together with the TMDB id it identifies a title. | `MediaType`: `"movie"` or `"tv"`; column `media_type`; shown as "Movie" / "Series"; first segment of `/title/[type]/[id]` |
| My services | The page where the user picks a country and ticks the streaming services they subscribe to. The choices are stored in the profile. | Route `/services`; `src/components/ServicesView.tsx` |
| Offers | The ways to watch a title in a region, as three lists of streaming services: stream, rent and buy. Only the stream list counts for availability. With live data a link to a page with all viewing options accompanies them. | `offers`, `watchLink` on `TitleDetails`; "Where to watch in ...", "Stream", "Rent", "Buy", "All viewing options" |
| Operator | Whoever deploys an instance and configures its Supabase project, TMDB key and Google sign-in. The role comes from the README; nothing in the code or schema represents it. | No name in code |
| Pages | The four routes a user visits: watchlist (`/`), Discover, My services and the title page. Each shows its view only to a signed-in user and the sign-in screen otherwise. | `src/app/**/page.tsx`, `src/app/layout.tsx`; gate in `src/components/SignedIn.tsx` |
| Profile | A user's settings: region and the ids of the streaming services they subscribe to. The database row is created the first time settings are saved; until then the default region and no services apply. | `Profile`; table `profiles` (`region`, `provider_ids`) |
| Publishable key | The Supabase key that is delivered to the browser together with the project URL. It is public by design; row level security is what protects the data. | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Rating | A title's average score. With live data it is TMDB's vote average rounded to one decimal place, absent when TMDB has no votes for the title; the Demo Catalogue carries fixed values. | `rating`; shown with a star, for example "★ 8.4" |
| Ready to watch | The part of the to-watch list whose titles are streamable on at least one of the user's streaming services in their region. Everything else falls under "Not on your services": streaming elsewhere, not streaming, or availability unknown. The split appears once the user has chosen at least one service. | `src/components/WatchlistView.tsx` |
| Region | The country whose streaming services and availability apply to a user, as a two-letter upper-case code. The default is `NL`. Changing it clears the selected services, because services differ per country. | `region`, `src/lib/regions.ts`; shown as "Country" |
| Row level security (RLS) | The Postgres mechanism that restricts each table row to its owner. Both tables have one policy that lets a signed-in user read and write only rows carrying their own user id. | Policies in `supabase/migrations/` |
| Session | The signed-in state issued by Supabase. The Supabase Client restores it when the application loads and reports every sign-in and sign-out to AppProvider. | `user`, `authReady` in `src/components/AppProvider.tsx` |
| Shared Types and helpers | The domain types, the region list and a data-loading hook used by the other building blocks. | `src/lib/types.ts`, `src/lib/regions.ts`, `src/lib/use-loaded.ts` |
| Sign-in gate | The component every page wraps its view in. It shows a loading placeholder, the sign-in screen, or the view, depending on the session and on whether the user's data has loaded. It runs in the browser only; access to data is enforced by row level security. | `SignedIn` in `src/components/SignedIn.tsx` |
| Streamable | Watchable without paying per title: included in a subscription, free, or free with advertising. Renting and buying do not count. | `streamable` in `src/lib/tmdb.ts` (TMDB's `flatrate`, `free`, `ads`) |
| Streaming service | A service that carries titles, such as Netflix or Videoland, identified by a numeric id. The list offered to a user depends on their region. | `Provider`, `providerIds`, `provider_ids`; shown as "service". "Provider" in `src/lib/supabase.ts` and `AuthForm` means a sign-in provider instead. |
| Supabase | External service that provides authentication and the Postgres database. The browser talks to it directly. | See [Context and Scope](03-context-and-scope.md) |
| Supabase Client | The single browser-side client for Supabase; absent when the Supabase URL and publishable key are not configured. | `getSupabase()` in `src/lib/supabase.ts` |
| Title | A movie or a series in the catalogue. It comes in two shapes: a summary for lists and cards, and details for the title page. | `TitleSummary`, `TitleDetails` in `src/lib/types.ts` |
| Title key | Text form of a title's identity, media type and TMDB id joined by a colon, for example `movie:27205`. Used to key availability and to compare titles. | `titleKey()` in `src/lib/types.ts`; parameter `items` of `/api/availability` |
| Title page | The page for one title: facts, overview, offers, trailers and the buttons that add it to the watchlist, mark it watched or favourite, or remove it. | Route `/title/[type]/[id]`; `src/components/TitleView.tsx` |
| TMDB | The Movie Database, the external source of titles, artwork, streaming service lists, availability and trailer references. | See [Context and Scope](03-context-and-scope.md) |
| TMDB Client | Server-only module that calls the TMDB API with the configured key and caches the results. | `src/lib/tmdb.ts`; `TMDB_API_KEY` |
| TMDB id | The number TMDB assigns to a title. With the media type it identifies a title in addresses, in the Catalogue API and in the database. | `id` on a title, `tmdbId`, column `tmdb_id` |
| Trailer | A YouTube video for a title, known by its YouTube video id and a name. Teasers stand in when a title has no trailer. The title page shows a still image and loads the YouTube player only when the user presses play. | `Trailer` (`key`, `name`); `src/components/Trailers.tsx` |
| UI Components | The React components of the interface: one view per page, plus cards, rows, the sign-in form, header, footer and error banner. | `src/components/` |
| User | A person with an account in Supabase, created with email and password or through Google sign-in. A user owns one profile and one watchlist. | `user`; `auth.users` referenced by both tables |
| Watch link | A link to a page listing all viewing options for a title in the user's region. The address is supplied by TMDB; the Demo Catalogue has none. | `watchLink`; "All viewing options" in the interface |
| Watch status | Whether a watchlist item is still to watch or has been watched. Marking an item watched records the time; moving it back clears it. | `WatchStatus`: `"to_watch"` or `"watched"`; columns `status`, `watched_at`; tabs "To watch" / "Watched" |
| Watchlist | A user's list of titles, shown on the home page and split by watch status. | Route `/`; `src/components/WatchlistView.tsx`; "Watchlist" in the navigation, "Watch next" as page heading, "my list" on buttons |
| Watchlist item | One title on one user's watchlist. It stores the TMDB id and media type, a copy of the title's name, year and poster path, the watch status, the favourite flag and timestamps. A user can hold a title only once. | `WatchlistItem`; table `watchlist_items` |
| Write queue | The chain through which the AppProvider sends changes to Supabase one at a time, in the order the user made them, after showing them on screen. A failed write reloads profile and watchlist from the database. It exists per browser tab and only in memory. | `writeQueue` in `src/components/AppProvider.tsx` |
| YouTube | External video service that hosts the trailers. The browser loads still images and, on play, the embedded player from it. | See [Context and Scope](03-context-and-scope.md) |
