# 3. Context and Scope

Movie Tracker is a web application with two halves that have different
neighbours: a browser side (Pages, UI Components, AppProvider) and a server
side (Catalogue API, Catalogue, TMDB Client). Seen from outside it does three
things: it lets a user sign in, it keeps that user's watchlist and streaming
services, and it answers questions about titles and where they can be streamed.
It stores nothing itself. Accounts and user data live in Supabase, and title
data comes from the TMDB API or, when no TMDB key is configured, from the
built-in Demo Catalogue.

The inside of the box is described in the
[Building Block View](05-building-block-view.md).

## Context diagram

```mermaid
flowchart LR
    user(["User"])
    operator(["Operator"])

    subgraph mt ["Movie Tracker"]
        client["Browser side<br/>Pages, UI Components, AppProvider"]
        server["Server side<br/>Catalogue API, Catalogue, TMDB Client"]
        client -- "GET /api/*, JSON" --> server
    end

    supabase[("Supabase<br/>authentication and Postgres")]
    google["Google<br/>OAuth sign-in"]
    tmdb["TMDB<br/>API and image host"]
    youtube["YouTube"]
    justwatch["JustWatch"]

    user -- "watchlist, services, search" --> client
    client -- "sign-in, profile and watchlist rows" --> supabase
    client -. "redirect for Google sign-in" .-> google
    google -. "confirmed identity" .-> supabase
    server -- "catalogue lookups, API key" --> tmdb
    client -- "posters, backdrops, service logos" --> tmdb
    client -- "trailer stills and player" --> youtube
    justwatch -. "availability data" .-> tmdb
    operator -. "environment variables" .-> mt
    operator -. "project and sign-in settings" .-> supabase
```

Solid arrows are exchanges the code in this repository performs. Dotted arrows
are exchanges it starts or depends on but that run between other parties.

| Element | Kind | Role in the context |
| --- | --- | --- |
| User | Person | Signs in and uses the four pages. Until signed in, every page shows only the sign-in screen (`src/components/SignedIn.tsx`). There is one kind of user; no administrator role exists in the code or the Database Schema. |
| Operator | Person | Whoever runs an instance: sets the environment variables, applies the Database Schema and configures the Supabase project and the Google OAuth client. This role is described by the README only; nothing in the code represents it. |
| Supabase | External system | Authenticates users and stores their data in Postgres. |
| Google | External system | Identity provider for "Continue with Google". Reached through Supabase, never called directly by Movie Tracker. |
| TMDB | External system | Source of titles, artwork and streaming availability: the TMDB API for data, a separate image host for pictures. |
| YouTube | External system | Hosts the trailers shown on a title page. |
| JustWatch | Upstream of TMDB | Supplies the availability data that TMDB serves. Movie Tracker has no connection to it; it appears here because the footer credits it when live data is in use (`src/components/Footer.tsx`). |

## Business context

| Partner | Movie Tracker receives | Movie Tracker sends |
| --- | --- | --- |
| User | Email address and password, or the choice to sign in with Google; country and subscribed streaming services; titles to add, remove, mark watched or favourite; search text | The watchlist split into ready to watch and not available on the user's services; search and browse results; title pages with where to stream, rent or buy, and trailers |
| Supabase | A session for the signed-in user; the user's profile (country, service ids) and watchlist rows; whether Google sign-in is switched on for the project | Sign-up, sign-in and sign-out requests; reads and writes of the user's own `profiles` row and `watchlist_items` rows |
| Google | Nothing directly. The result of a Google sign-in arrives as a Supabase session | The user's browser, redirected there to pick an account |
| TMDB API | Streaming services per country, search results, popular titles per service, title details, per-country offers (stream, rent, buy), trailer references, a link to all viewing options | Search text, title ids, service ids, a two-letter country code, and the API credential. No user identity |
| TMDB image host | Poster, backdrop and service logo images | Image paths taken from TMDB API responses or from stored watchlist rows |
| YouTube | Trailer still images and the embedded player | Video ids taken from TMDB API responses |

Three things follow from how the exchanges are split.

- **User data and title data never meet on the server.** The server side
  handles only catalogue lookups and is not told who is asking. The browser
  side talks to Supabase on its own. Combining the two (which watchlist titles
  are on the user's services) happens in the browser.
- **The watchlist stores a copy of what it needs to display.** Each row keeps
  the TMDB id and media type together with title, year and poster path, so the
  list can be shown without asking the catalogue. Only availability is looked
  up again.
- **Streaming services are data, not partners.** Netflix, Disney+ and the
  others exist in Movie Tracker only as ids, names and logos from the
  catalogue. Movie Tracker does not connect to them and plays no content; it
  links out to a viewing-options page supplied by TMDB and to YouTube.

Without `TMDB_API_KEY` the server side makes no outbound calls at all: the
Catalogue answers every lookup from the Demo Catalogue, which carries no
artwork and no trailers, so the browser has nothing to load from the TMDB image
host or YouTube either. Supabase is still needed for sign-in in that mode.

## Technical context

| From | To | Channel |
| --- | --- | --- |
| User's browser | Movie Tracker server side | HTTP(S). Pages at `/`, `/discover`, `/services` and `/title/[type]/[id]`. |
| API Client (`src/lib/api.ts`), in the browser | Catalogue API (`src/app/api/*/route.ts`) | Same-origin HTTP `GET` with query parameters, JSON responses. Five endpoints: `/api/providers`, `/api/search`, `/api/discover`, `/api/availability`, `/api/title/[type]/[id]`. A request the handler rejects gives `400`, a failed catalogue lookup gives `502`, both with a JSON `error` message. |
| Supabase Client (`src/lib/supabase.ts`), in the browser | Supabase | HTTPS through the `@supabase/supabase-js` SDK: its authentication calls and table queries on `profiles` and `watchlist_items`. One additional plain `GET` to the project's `/auth/v1/settings` checks whether Google sign-in is enabled before offering the redirect. |
| User's browser | Google, then Supabase, then back | Browser redirects started by the SDK's OAuth sign-in call (`src/components/AuthForm.tsx`). According to the README setup, Google returns the user to the Supabase project's callback address, and Supabase returns them to the page they started from. A failure comes back as `error` or `error_description` in the address, which the sign-in form displays. |
| Supabase | User's mailbox | Sign-up confirmation email with a link back to the site, when the Supabase project requires confirmed addresses. Sent by Supabase, not by Movie Tracker. |
| TMDB Client (`src/lib/tmdb.ts`), on the server | TMDB API | HTTPS `GET` to `https://api.themoviedb.org/3`, JSON responses, language fixed to `en-US`. Results are cached on the server; see [Cross-cutting Concepts](08-crosscutting-concepts.md). |
| User's browser | TMDB image host | HTTPS image requests to `image.tmdb.org`, as plain `<img>` elements. |
| User's browser | YouTube | A still image from `i.ytimg.com` when a title page with trailers is shown; the player from `www.youtube-nocookie.com` in an `<iframe>` only after the user presses play; an ordinary link to `www.youtube.com` (`src/components/Trailers.tsx`). |

Nothing calls into Movie Tracker except browsers: there are no webhooks,
scheduled jobs or server-to-server interfaces, and the Catalogue API is
read-only.

The root layout (`src/app/layout.tsx`) declares the Geist typefaces through the
framework's `next/font/google` module. Whether that leads to a request to
Google at build time, at run time or not at all is framework behaviour that
could not be checked in this checkout, so it is not drawn above.

### Credentials and who holds them

| Credential | Held by | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser | Public by design: `.env.example` states that both ship to the browser and that row level security protects the data. Without them the app shows a notice instead of the sign-in form. |
| User's password | Nobody in Movie Tracker | Typed into the sign-in form and passed straight to Supabase by the SDK. It never reaches the Movie Tracker server side and has no column in the Database Schema. |
| User session | Browser | Issued by Supabase and kept by the Supabase Client, which is created with the SDK's default settings. The Movie Tracker server side never sees it. |
| `TMDB_API_KEY` | Server side only | Read in `src/lib/tmdb.ts` and `src/lib/catalog.ts`. Either kind of TMDB credential is accepted: a v3 key is sent as a query parameter, a v4 read access token as a bearer header. Optional. |
| Google OAuth client ID and secret | Supabase project settings | Entered in the Supabase dashboard according to the README. Not present in this repository or its environment variables. |
| TMDB image host, YouTube | None | Public, unauthenticated requests from the browser. |

Two boundary facts matter for anyone changing these interfaces.

- **Supabase is the only guard on user data.** Because the browser reads and
  writes the tables directly, the row level security policies in
  `supabase/migrations/` are what keep one user's rows from another. No code
  in this repository sits in that path. See
  [Cross-cutting Concepts](08-crosscutting-concepts.md).
- **The Catalogue API does not check who is calling.** The route handlers have
  no session to inspect, so the endpoints answer any request that reaches the
  host, signed in or not. They expose only catalogue data, but each request that is
  not served from the cache makes calls to TMDB with the operator's key. See
  [Risks and Technical Debt](11-risks-and-technical-debt.md).

## Open questions

> **Open question:** Is `TMDB_API_KEY` set on the running instance, or does it
> run on the Demo Catalogue? The code supports both and the repository does not
> say which is in use.

> **Open question:** Is Google sign-in switched on in the Supabase project that
> the running instance uses? The code asks Supabase at run time and works
> either way.

> **Open question:** Which mail service delivers the sign-up confirmation
> emails: Supabase's built-in one, a custom SMTP server, or none because email
> confirmation is turned off? The README describes all three options, and the
> choice adds or removes an external system from this context.

> **Open question:** Who is the operator, and is this a single-household
> instance or one open to the public? The answer decides whether the
> unauthenticated Catalogue API is a concern.
