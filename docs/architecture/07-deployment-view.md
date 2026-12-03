# 7. Deployment View

Movie Tracker is one Next.js application plus one Supabase project. The
repository contains no deployment configuration: no container or
infrastructure files, no CI/CD pipeline, no hosting provider config. The
README's "Deploying" section says only that any host that runs Next.js works.
This section therefore documents what the code requires of a host and of the
services around it, and leaves the actual hosting setup as an open question.

> **Open question:** Where does the deployed site run (provider, region), and
> who operates it? The only pointer in the repository is the address the
> end-to-end suite targets by default, a `vercel.app` address in
> `playwright.config.js`, which the README calls "the deployed site". No
> provider configuration is checked in, and the `.vercel` entry in
> `.gitignore` is part of the stock Next.js ignore list.

## 7.1 Infrastructure overview

```mermaid
flowchart LR
  subgraph device["User's device"]
    subgraph browser["Web browser"]
      ui["Pages, UI Components,<br/>AppProvider"]
      apiClient["API Client"]
      sbClient["Supabase Client"]
    end
  end

  subgraph host["Application host (provider not defined in the repository)"]
    subgraph next["Next.js server on Node.js"]
      pages["Pages"]
      api["Catalogue API"]
      cat["Catalogue"]
      tmdbClient["TMDB Client"]
      demo["Demo Catalogue"]
    end
  end

  subgraph supabase["Supabase project"]
    auth["Authentication"]
    db[("Postgres with the<br/>Database Schema")]
  end

  tmdbApi["TMDB API"]
  tmdbImg["TMDB image host"]
  google["Google"]
  youtube["YouTube"]

  ui -- "HTTP(S): pages and scripts" --> pages
  apiClient -- "HTTP(S): /api/*" --> api
  api --> cat
  cat --> tmdbClient
  cat --> demo
  tmdbClient -- "HTTPS with TMDB_API_KEY" --> tmdbApi
  sbClient -- "HTTPS with publishable key" --> auth
  sbClient -- "HTTPS with publishable key and user session" --> db
  ui -- "HTTPS: posters, backdrops, logos" --> tmdbImg
  ui -- "HTTPS: stills, embedded player" --> youtube
  auth -. "OAuth sign-in, by browser redirect" .-> google
```

| Node | What it is | What runs or lives there |
| --- | --- | --- |
| Web browser | The user's own device | The client side of Pages, all UI Components, AppProvider, API Client, Supabase Client. The signed-in session is kept here by the Supabase Client. |
| Application host | A machine or platform that runs the Next.js server on Node.js. Not defined in the repository. | Pages (served to the browser), Catalogue API, Catalogue, TMDB Client, Demo Catalogue. Holds `TMDB_API_KEY`. |
| Supabase project | Managed service, one project | Authentication (email and password, Google) and Postgres with the tables from `supabase/migrations/`. |
| TMDB API | External service, `api.themoviedb.org` | Called only from the application host. |
| TMDB image host | External service, `image.tmdb.org` | Artwork, loaded directly by the browser. |
| Google | External service | Sign-in with a Google account. Reached by browser redirect during the OAuth flow that Supabase runs. |
| YouTube | External service, `i.ytimg.com` and `www.youtube-nocookie.com` | Trailer still images, and the embedded player once the user presses play. Loaded directly by the browser. |

What is exchanged with each external system is described in
[Context and Scope](03-context-and-scope.md).

Two connections follow from this layout and shape everything else:

- **The application host never talks to Supabase.** All authentication and
  all reads and writes of `profiles` and `watchlist_items` go from the browser
  straight to the Supabase project (`src/lib/supabase.ts`,
  `src/components/AppProvider.tsx`). Access is restricted by the row level
  security policies in the Database Schema, see
  [Cross-cutting Concepts](08-crosscutting-concepts.md).
- **The browser never talks to the TMDB API.** Catalogue data reaches it only
  through the Catalogue API on the application host, which is where the TMDB
  key stays (`src/lib/tmdb.ts`).

## 7.2 Which building block runs where

Names as in the [Building Block View](05-building-block-view.md).

| Building block | Path | Runs on |
| --- | --- | --- |
| Pages | `src/app/**/page.tsx`, `src/app/layout.tsx` | Application host serves them; each page only wraps a client-side view, which loads its data in the browser |
| UI Components | `src/components/` | Browser. Most are marked `"use client"`; the few without the directive (`Poster`, `ProviderChip`, `TypeFilter`, `Icons`) are imported only by components that are. |
| AppProvider | `src/components/AppProvider.tsx` | Browser |
| API Client | `src/lib/api.ts` | Browser |
| Supabase Client | `src/lib/supabase.ts` | Browser |
| Catalogue API | `src/app/api/*/route.ts`, `src/lib/api-params.ts` | Application host, per request |
| Catalogue | `src/lib/catalog.ts` | Application host |
| TMDB Client | `src/lib/tmdb.ts` | Application host |
| Demo Catalogue | `src/lib/sample-data.ts` | Application host |
| Shared Types and helpers | `src/lib/types.ts`, `src/lib/regions.ts`, `src/lib/use-loaded.ts` | Both (`use-loaded.ts` browser only) |
| Database Schema | `supabase/migrations/` | Supabase project (Postgres) |

## 7.3 What the code requires of the application host

| Requirement | Why | Evidence |
| --- | --- | --- |
| Runs a Next.js server, not a static file export | The Catalogue API handles each request on the server and reads `TMDB_API_KEY` there; `next.config.ts` sets no export mode | `src/app/api/*/route.ts`, `next.config.ts` |
| Build and start with the package scripts | `npm run build` (`next build`), then `npm run start` (`next start`) | `package.json` |
| Node.js 22 or newer | The locked `@supabase/supabase-js` declares `node >=22.0.0`; the locked `next` declares `>=20.9.0`. `package.json` itself declares no `engines` and there is no version file. | `package-lock.json` |
| Outbound HTTPS to `api.themoviedb.org` | Only when `TMDB_API_KEY` is set | `src/lib/tmdb.ts` |
| Environment variables from section 7.5 | | `.env.example` |
| Captures the server's standard error output | A failed catalogue lookup is logged with `console.error` and answered with a 502; there is no other logging | `src/lib/api-params.ts` |

What the code does **not** ask of the host: a database, file storage, a
session store or any secret other than the optional TMDB key. The application server keeps no
user data; everything a user owns is in the Supabase project.

The TMDB Client caches its lookups with the framework's `"use cache"`
directive (lifetimes of hours, and days for the list of streaming services),
enabled by `cacheComponents` in `next.config.ts`. No cache handler or external
cache is configured, so where cached entries are kept, and whether they survive
a restart or are shared between several server instances, is whatever the
framework does by default on the chosen host. See
[Cross-cutting Concepts](08-crosscutting-concepts.md).

The root layout loads the Geist typefaces through `next/font/google`
(`src/app/layout.tsx`).

> **Open question:** Does the build or the running server need network access
> to Google's font service for this? The framework documentation is not
> installed in this checkout, so it was not verified.

The Catalogue API routes perform no authentication check, so on a publicly
reachable host anyone can call them, and with live data each uncached call
spends the site's TMDB quota. See
[Risks and Technical Debt](11-risks-and-technical-debt.md).

## 7.4 Environments

| Environment | How it is started | Address | Configuration source |
| --- | --- | --- | --- |
| Local development | `npm install`, then `npm run dev` | `http://localhost:3000` | `.env.local`, copied from `.env.example` (ignored by git) |
| Deployed site | `npm run build`, then `npm run start`, on the application host | The default `baseURL` in `playwright.config.js`; not recorded anywhere else | Environment variables set on the host |

No staging or preview environment is defined, and there is no automated
build, test or release pipeline. Deployment steps are manual.

The end-to-end suite has no environment of its own. `npm run test:e2e` starts
a Chromium browser on the machine where it is run and points it at the
deployed site, or at the address in the `BASE_URL` variable, for example a
local `npm run dev` or a preview deployment. The suite does not start the
application itself. The application under test has to run in live mode and be
built with the two Supabase variables; the Supabase project behind them is
never contacted, because the test browser answers those requests itself. See
[Cross-cutting Concepts](08-crosscutting-concepts.md#813-automated-testing).

Independent of the environment, the application runs in one of two catalogue
modes, chosen per request by the Catalogue (`src/lib/catalog.ts`) from the
presence of `TMDB_API_KEY`:

| Mode | Condition | Effect |
| --- | --- | --- |
| Live | `TMDB_API_KEY` is set | Catalogue data comes from the TMDB API through the TMDB Client. The footer shows the TMDB and JustWatch attribution. |
| Demo | `TMDB_API_KEY` is empty or missing | Catalogue data comes from the Demo Catalogue, with no artwork or trailers. The application host then makes no calls to TMDB. The footer says that demo data is shown. |

> **Open question:** Do local development and the deployed site use the same
> Supabase project? The README's setup puts both the deployed address and
> `http://localhost:3000` on one project's redirect list, which suggests a
> single shared project, but the repository cannot confirm it.

> **Open question:** Does the deployed site run in live or demo mode? The
> end-to-end suite, which targets it by default, expects live mode.

## 7.5 Configuration

### Environment variables of the application

Names and purpose only; values are never committed (`.gitignore` excludes
every `.env*` file except `.env.example`).

| Variable | Required | Read by | Visible to | Without it |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase Client | Browser (public by design) | No Supabase Client is created; the sign-in screen states that accounts are not configured and nothing behind sign-in is reachable |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase Client | Browser (public by design) | Same as above |
| `TMDB_API_KEY` | no | Catalogue, TMDB Client | Application host only | Demo mode |

`TMDB_API_KEY` accepts either kind of TMDB credential, a v3 API key or a v4
read access token; the TMDB Client detects which one it was given.

The two Supabase values are read in a module that runs in the browser, so they
are part of what the site serves to every visitor. They must therefore be
available when the application is built, not only when it is started. This
follows the Next.js convention for `NEXT_PUBLIC_` variables and was not checked
against the installed framework version.

`next.config.ts` holds the only other application settings: `cacheComponents`,
`partialPrefetching`, and the Tailwind CSS loader for Turbopack. None of them
differ per environment.

### Supabase project

Set up outside the repository, in the Supabase dashboard. The first item is
the only one with a source file here.

| Setting | Needed because |
| --- | --- |
| Database Schema applied | `supabase/migrations/` creates `profiles` and `watchlist_items`, enables row level security on both and adds one owner-only policy each. The tables reference Supabase's own `auth.users`. |
| Site URL set to the deployed address | Supabase falls back to it when a requested redirect is not allowed (README) |
| Redirect URLs contain `https://<site>/**`, and `http://localhost:3000/**` for local development | The sign-in form asks Supabase to send the user back to the page they were on, so any path of the site can be a redirect target (`src/components/AuthForm.tsx`) |
| Sign-up email delivery: custom SMTP, or "Confirm email" turned off | Supabase's built-in email service delivers only to members of the Supabase organisation (README) |
| Google provider enabled, with the Google client ID and secret | Only for Google sign-in. While it is off, the sign-in form detects this from the project's public auth settings and tells the user instead of redirecting. |

The repository contains no Supabase CLI configuration (`supabase/config.toml`
is absent) and no script that applies the migrations.

> **Open question:** How are the migrations in `supabase/migrations/` applied
> to the Supabase project, and by whom?

> **Open question:** Which of the two sign-up email options is in use: custom
> SMTP, or email confirmation turned off?

### Google Cloud

Only for Google sign-in, set up in the Google Cloud console as described in the
README: an OAuth client of type "Web application" whose authorised JavaScript
origins are the site's address (and `http://localhost:3000`), and whose
authorised redirect URI is the Supabase project's
`/auth/v1/callback` address. The client secret is stored in the Supabase
project, not in this application.

> **Open question:** Is the Google OAuth app published, or still in "Testing"
> where only listed test users can sign in?

### Where each credential is held

| Credential | Held by |
| --- | --- |
| Supabase publishable key | Application build, and every browser that loads the site |
| User session | The user's browser |
| TMDB key | Application host environment |
| Google OAuth client secret | Supabase project |
| Database credentials | Supabase only; the application has none |
