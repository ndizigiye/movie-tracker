# 6. Runtime View

Six scenarios show how the building blocks from the
[Building Block View](05-building-block-view.md) work together.

Two facts hold in every scenario:

- The UI Components, the AppProvider, the API Client and the Supabase Client
  run in the browser. The Catalogue API, the Catalogue, the TMDB Client and the
  Demo Catalogue run on the Next.js server.
- The browser talks to Supabase directly. No server code in this repository
  uses Supabase, and the Catalogue API routes do not check who is calling.
  The browser reaches TMDB data only through the Catalogue API; artwork is the
  exception and is loaded straight from TMDB's image host.

| # | Scenario | Shows |
| --- | --- | --- |
| [6.1](#61-opening-the-app) | Opening the app | Session restore and the sign-in gate |
| [6.2](#62-watchlist-ready-to-watch-or-not) | Watchlist: ready to watch or not | The primary use case |
| [6.3](#63-signing-in-with-google) | Signing in with Google | The security relevant flow |
| [6.4](#64-changing-the-watchlist-and-a-failed-write) | Changing the watchlist, and a failed write | Writes to Supabase and their failure path |
| [6.5](#65-catalogue-request-live-demo-or-unavailable) | Catalogue request: live, demo or unavailable | The exchange with the TMDB API and its fallback |
| [6.6](#66-title-page-and-trailer) | Title page and trailer | The exchange with YouTube |

## 6.1 Opening the app

Every route renders the same shell: `src/app/layout.tsx` wraps the page in the
AppProvider, and every page wraps its view in `SignedIn`
(`src/components/SignedIn.tsx`). The view appears only once a signed-in user's
data has loaded.

```mermaid
sequenceDiagram
    actor U as User
    participant P as Pages
    participant G as UI Components<br/>(SignedIn)
    participant A as AppProvider
    participant C as API Client
    participant API as Catalogue API
    participant S as Supabase Client
    participant SB as Supabase

    U->>P: open a route
    P-->>U: shell with a loading placeholder
    A->>C: fetchProviders(region)
    C->>API: GET /api/providers
    API-->>A: catalogue source and the services of the region
    A->>S: auth.onAuthStateChange
    S-->>A: restored session, or none
    alt no session
        G-->>U: sign-in screen with AuthForm
    else session
        par
            A->>S: read own row from profiles
        and
            A->>S: read watchlist_items, newest first
        end
        S->>SB: two queries
        SB-->>A: the rows that row level security allows
        A-->>G: dataReady
        G-->>U: the view of the page
    end
```

| Step | What happens | Where |
| --- | --- | --- |
| Shell | `SignedIn` shows a loading placeholder until the AppProvider reports `authReady`, and for a signed-in user until it reports `dataReady`. | `src/components/SignedIn.tsx` |
| Services of the region | The AppProvider loads the list of streaming services for the profile's region, first for the default region and again whenever the region changes. This does not wait for sign-in. The answer also says whether the catalogue is live or the demo, which the footer displays. | `AppProvider`, `fetchProviders` in `src/lib/api.ts`, `src/app/api/providers/route.ts` |
| Session | The AppProvider subscribes to the Supabase Client's auth state. The callback fires once with the restored session and again on every sign-in and sign-out. | `AppProvider` |
| User data | `fetchUserData` reads the profile and the watchlist in parallel. The watchlist query carries no user filter: the row level security policy of the Database Schema limits it to the user's own rows. | `AppProvider`, `supabase/migrations/` |
| First sign-in | A user without a `profiles` row gets the default profile (default region, no services). The row is created the first time settings are saved (see [6.4](#64-changing-the-watchlist-and-a-failed-write)). | `AppProvider` |

Variations:

- **Supabase not configured.** When `NEXT_PUBLIC_SUPABASE_URL` or
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is missing, `getSupabase()` returns
  null, the AppProvider is ready at once with no user, and the AuthForm shows a
  notice that accounts are not configured.
- **Loading the user data fails.** The AppProvider sets an error, which
  `ErrorBanner` shows. `dataReady` stays false, so the loading placeholder
  stays on screen; nothing retries the load.
- **Sign-out.** The header calls `signOut`, the auth state callback fires
  without a session, and the AppProvider drops the profile and the watchlist.
  `SignedIn` falls back to the sign-in screen.

## 6.2 Watchlist: ready to watch or not

The home route `/` shows the watchlist. For the titles still to watch,
`WatchlistView` asks where each one is streaming in the user's region and
compares the answer with the services in the user's profile.

```mermaid
sequenceDiagram
    participant V as UI Components<br/>(WatchlistView)
    participant A as AppProvider
    participant C as API Client
    participant API as Catalogue API<br/>(availability)
    participant K as Catalogue
    participant T as TMDB Client
    participant X as TMDB API

    A-->>V: watchlist items and profile
    V->>C: fetchAvailability(keys, region)
    C->>API: GET /api/availability
    API->>K: getAvailability(titles, region)
    loop every title, in parallel
        K->>T: tmdbProviderIds(mediaType, id, region)
        opt not in the cache
            T->>X: GET watch providers of the title
            X-->>T: offers per country
        end
        T-->>K: services that stream the title in the region
    end
    K-->>API: service ids per title key
    API-->>C: source and availability
    C-->>V: availability
    V->>V: split the list by the services in the profile
```

| Step | What happens | Where |
| --- | --- | --- |
| Request | The keys have the form `movie:27205` or `tv:1396`. The API Client sends at most 150 per request and merges the answers; the route rejects more than 200 with status 400. | `fetchAvailability` in `src/lib/api.ts`, `src/app/api/availability/route.ts` |
| Reload | The lookup is keyed by region and by the set of titles to watch (`useLoaded`), so it runs again when either changes. While it runs, the view keeps the previous answer for the same region. | `src/lib/use-loaded.ts`, `WatchlistView` |
| Lookup | One lookup per title, cached by the TMDB Client. A service counts when the title is included in a subscription, free, or free with advertising in that region; rent and buy offers do not count. | `tmdbProviderIds` in `src/lib/tmdb.ts` |
| Partial failure | A title whose lookup fails is left out of the answer, so the caller can tell "unknown" from "not streaming anywhere". The other titles are unaffected. | `getAvailability` in `src/lib/catalog.ts` |
| Split | "Ready to watch" holds the titles with at least one service that is also in the profile. Everything else, including titles with unknown availability, goes under "Not on your services". With no services chosen there is one undivided list. | `WatchlistView` |

Without `TMDB_API_KEY` the Catalogue answers from the Demo Catalogue instead of
the TMDB Client; [6.5](#65-catalogue-request-live-demo-or-unavailable) shows
that branch. How long lookups are cached is described in
[Cross-cutting Concepts](08-crosscutting-concepts.md).

## 6.3 Signing in with Google

The AuthForm offers email and password, and Google. The Google flow leaves the
site and comes back; the repository has no callback route and no token handling
of its own.

```mermaid
sequenceDiagram
    actor U as User
    participant F as UI Components<br/>(AuthForm)
    participant S as Supabase Client
    participant SB as Supabase
    participant GG as Google
    participant A as AppProvider

    U->>F: Continue with Google
    F->>S: isProviderEnabled(google)
    S->>SB: GET /auth/v1/settings
    SB-->>S: sign-in providers switched on
    alt Google is switched off
        F-->>U: message that Google sign-in is not available
    else switched on, or the check itself failed
        F->>S: auth.signInWithOAuth(google)
        S-->>U: browser leaves the site
        U->>SB: start sign-in
        SB->>GG: account chooser
        GG-->>SB: back to the Supabase callback address
        SB-->>U: back to the page the user started from
        alt signed in
            S-->>A: auth state callback with the session
            A->>SB: load profile and watchlist as in 6.1
        else sign-in failed
            F-->>U: error text taken from the return address
        end
    end
```

| Step | What happens | Where |
| --- | --- | --- |
| Check | Before leaving the site, the form asks Supabase's public settings endpoint whether Google is switched on, so that a project without it does not strand the visitor on the auth server's error page. If the check fails, the answer is yes and sign-in proceeds. | `isProviderEnabled` in `src/lib/supabase.ts` |
| Leaving | `signInWithOAuth` is called with the current page as the return address and `prompt=select_account`, so Google always offers the account chooser. According to the README, Supabase honours the return address only when it is on the project's list of redirect addresses. | `continueWithGoogle` in `src/components/AuthForm.tsx` |
| Supabase and Google | The exchange between the two happens outside this code base. The addresses involved are set up in the Supabase dashboard and the Google Cloud console as the README describes. | `README.md` |
| Return | The Supabase Client, created with default options, establishes the session. The AppProvider learns of it through its auth state callback and continues as in [6.1](#61-opening-the-app). | `src/lib/supabase.ts`, `AppProvider` |
| Failure | The auth server reports a failed sign-in in the query or fragment of the return address. The AuthForm shows that text and removes it from the address, so a reload starts clean. | `redirectError` in `src/components/AuthForm.tsx` |

Email and password use the same form: `auth.signInWithPassword` to sign in, and
`auth.signUp` to create an account, with the site's origin as the address for
the confirmation link. When sign-up returns no session, the project requires
the address to be confirmed first and the form says so. In every case the
AppProvider picks up the session the same way as above.

Which sign-in methods are switched on and whether new addresses must be
confirmed is configuration of the Supabase project, not of this repository. The
README lists the settings; see also the
[Deployment View](07-deployment-view.md).

## 6.4 Changing the watchlist, and a failed write

Adding a title stands for every change the user makes: the screen changes at
once, the write follows, and a failed write resets the screen to what the
database holds.

```mermaid
sequenceDiagram
    actor U as User
    participant V as UI Components<br/>(TitleCard, TitleView)
    participant A as AppProvider
    participant S as Supabase Client
    participant SB as Supabase

    U->>V: add title
    V->>A: addItem(title)
    A-->>V: watchlist including the new title
    A->>A: queue the write behind earlier writes
    A->>S: insert into watchlist_items
    S->>SB: insert
    alt stored, or already on the list
        SB-->>A: no error
    else write failed
        SB-->>A: error
        A-->>V: error message in ErrorBanner
        A->>S: fetchUserData
        S->>SB: read profile and watchlist
        SB-->>A: stored state
        A-->>V: profile and watchlist reset to the stored state
    end
```

| Step | What happens | Where |
| --- | --- | --- |
| Show first | The AppProvider updates its state before the write starts, so the view changes immediately. | `addItem` in `src/components/AppProvider.tsx` |
| Queue | Writes go out strictly one after another through a single promise chain (`writeQueue`), so an older change cannot be committed after a newer one. | `write` in `AppProvider` |
| Authorisation | The row carries the user's id. The row level security policies of the Database Schema accept only rows of the signed-in user. | `supabase/migrations/` |
| Duplicate | A unique violation (Postgres code `23505`) means the title was already on the list, for example added from another device. It counts as success. | `addItem` |
| Failure | The error goes to `ErrorBanner`, then `fetchUserData` reloads the profile and the watchlist and replaces the state on screen. If that reload fails too, the state stays as it is and only the error message remains. | `write` |

The other changes take the same path through `write`:

| Action | Function | Write |
| --- | --- | --- |
| Remove a title | `removeItem` | delete from `watchlist_items` |
| Mark as watched, move back, favourite | `updateItem` | update of only the columns that changed |
| Tick or untick a service | `toggleProvider` | upsert of the user's `profiles` row |
| Change country | `setRegion` | upsert of the `profiles` row with the services cleared |

A new country also changes the profile's region in the AppProvider, which
reloads the services of the region (6.1) and the availability of the watchlist
(6.2).

## 6.5 Catalogue request: live, demo or unavailable

All five Catalogue API routes follow one pattern: parse the parameters, call the
Catalogue inside `respond` (`src/lib/api-params.ts`), and return JSON that names
the catalogue source. The Catalogue decides per call between the TMDB Client
and the Demo Catalogue. Search on the `/discover` route is the example.

```mermaid
sequenceDiagram
    participant V as UI Components<br/>(DiscoverView)
    participant C as API Client
    participant API as Catalogue API<br/>(search)
    participant K as Catalogue
    participant D as Demo Catalogue
    participant T as TMDB Client
    participant X as TMDB API

    V->>C: fetchSearch(query, region)
    C->>API: GET /api/search
    API->>K: searchTitles(query, region)
    alt TMDB_API_KEY is not set
        K->>D: sampleSearch(query)
        D-->>K: matching demo titles
        K-->>API: results
        API-->>C: 200 with source sample
        C-->>V: results
    else TMDB_API_KEY is set
        K->>T: tmdbSearch(query, region)
        T->>X: GET /search/multi
        alt TMDB answers
            X-->>T: movies and series
            T->>X: watch providers per result
            X-->>T: offers per country
            T-->>K: results with service ids
            K-->>API: results
            API-->>C: 200 with source tmdb
            C-->>V: results
        else TMDB fails
            T-->>K: error
            K-->>API: error
            API-->>C: 502 with an error message
            C-->>V: error
            V->>V: show the message in place of results
        end
    end
```

| Step | What happens | Where |
| --- | --- | --- |
| Trigger | `DiscoverView` searches as the user types, after a pause of 300 ms. With an empty search box it calls `fetchDiscover` instead, which lists popular titles, limited to the user's services when that option is ticked. | `src/components/DiscoverView.tsx` |
| Input handling | Routes normalise the region to a two-letter code or the default, cut the search text to 100 characters, and answer 400 for an unknown media type or id on the title route and for too many titles on the availability route. | `src/app/api/*/route.ts`, `src/lib/api-params.ts`, `src/lib/regions.ts` |
| Source | `catalogSource()` returns `tmdb` when `TMDB_API_KEY` is set and `sample` otherwise. The choice follows configuration only: a failing TMDB does not switch the app to the Demo Catalogue. | `src/lib/catalog.ts` |
| Credential | The TMDB Client sends the key from the server, as a bearer token or as a query parameter depending on its form. The browser never receives it. | `tmdb` in `src/lib/tmdb.ts` |
| Tolerated failure | A failed availability lookup for a single result counts as "no services" and does not fail the search. | `withProviders` in `src/lib/tmdb.ts` |
| Upstream failure | Any other error from the TMDB Client is logged on the server and becomes status 502 with a fixed message. The API Client turns a non-success answer into an error carrying that message. | `respond` in `src/lib/api-params.ts`, `get` in `src/lib/api.ts` |

Where the error surfaces depends on the caller:

| Caller | Request | Shown as |
| --- | --- | --- |
| `DiscoverView`, `TitleView` | search, discover, title | message in place of the content |
| `WatchlistView` | availability | message above the list; the list stays, undivided |
| AppProvider | providers | `ErrorBanner` at the top of every page |

## 6.6 Title page and trailer

The route `/title/[type]/[id]` shows one title: where to stream, rent or buy it
in the user's region, and its trailers. The trailers bring in YouTube, which
only the browser talks to.

```mermaid
sequenceDiagram
    actor U as User
    participant V as UI Components<br/>(TitleView, Trailers)
    participant C as API Client
    participant API as Catalogue API<br/>(title)
    participant X as TMDB API
    participant Y as YouTube

    U->>V: open a title page
    V->>C: fetchTitle(mediaType, id, region)
    C->>API: GET /api/title/type/id
    API->>X: one request for details, offers and videos
    X-->>API: title data
    API-->>C: title with offers and trailers
    C-->>V: title
    V->>X: poster and backdrop from the image host
    V->>Y: still image of the first trailer
    U->>V: press play
    V->>Y: embedded player in an iframe
    Y-->>U: video
```

| Step | What happens | Where |
| --- | --- | --- |
| Title data | The route calls the Catalogue as in [6.5](#65-catalogue-request-live-demo-or-unavailable); the diagram leaves the Catalogue and the TMDB Client out. Live, the TMDB Client fetches details, watch providers and videos in one cached request. | `src/app/api/title/[type]/[id]/route.ts`, `tmdbTitle` in `src/lib/tmdb.ts` |
| Not found | When TMDB answers 404 the route returns `title: null` with status 200, and the view says the title could not be found. An address with an invalid type or id gets the same message without a request. | `tmdbTitle`, `src/components/TitleView.tsx` |
| Trailer choice | The server keeps only YouTube videos whose key has the shape of a YouTube id, prefers trailers over teasers, puts official uploads first, and returns at most four. | `pickTrailers` in `src/lib/tmdb.ts` |
| Artwork | The browser loads posters, backdrops and service logos directly from TMDB's image host, using addresses built by the API Client. | `posterUrl`, `backdropUrl`, `logoUrl` in `src/lib/api.ts` |
| Before play | The page shows a still image from YouTube's image host. The player is not loaded. | `src/components/Trailers.tsx`, `trailerThumbUrl` |
| Play | Pressing play replaces the still image with an iframe on YouTube's no-cookie domain. A link opens the same video on YouTube itself. | `Trailers`, `trailerEmbedUrl`, `trailerWatchUrl` |
| Watchlist buttons | Add, remove, watched and favourite on this page go through the AppProvider as in [6.4](#64-changing-the-watchlist-and-a-failed-write). | `TitleView` |

With the Demo Catalogue a title has no artwork and no trailers: the poster is a
generated placeholder and the trailer section is not rendered.
