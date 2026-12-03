# Movie Tracker

A personal watchlist for movies and series that knows which streaming services
you pay for. Add titles, tick your subscriptions (Netflix, Disney+, Videoland, …),
and the list splits into what is **ready to watch** on your services and what is not.

- **Watchlist** – to-watch and watched lists, favourites pinned to the top, filter by movies or series.
- **Discover** – search, or browse what is popular on your own services.
- **Title pages** – where to stream, rent or buy each title in your country, plus its trailers.
- **My services** – pick your country and subscriptions.
- **Accounts** – everyone signs in and gets their own list, synced across devices.

## Stack

- [Next.js](https://nextjs.org) (App Router) + TypeScript + Tailwind CSS
- [Supabase](https://supabase.com) for sign-in and storage (Postgres with row level security)
- [TMDB](https://www.themoviedb.org) for titles, artwork and streaming availability
  (availability data is supplied to TMDB by JustWatch)

## Running locally

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `.env.local` (see below), then:

```bash
npm run dev
```

Open http://localhost:3000.

## Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase publishable key |
| `TMDB_API_KEY` | no | TMDB v3 API key or v4 read access token |

### Movie data

Without `TMDB_API_KEY` the app uses a built-in **demo catalogue** (`src/lib/sample-data.ts`):
about 45 well-known titles with no artwork or trailers. Which service carries which title in the demo
is illustrative, not real. The demo uses real TMDB ids, so a watchlist built in demo mode
carries over.

Set `TMDB_API_KEY` to switch to live data: full search, posters, trailers, and current
streaming availability per country. Get a free key at https://www.themoviedb.org/settings/api. The key
stays on the server; the browser only talks to this app's `/api/*` routes.

### Supabase

The schema lives in `supabase/migrations/`. Two tables, each readable and writable only by
its owner:

- `profiles` – country and the ids of the streaming services the user subscribes to
- `watchlist_items` – one row per title, with status (`to_watch` / `watched`) and a favourite flag

Sign-in is email and password, or a Google account. Two settings in the Supabase dashboard
matter before other people can create accounts:

1. **Authentication → URL Configuration**: set **Site URL** to the deployed site's address and
   add `https://<your-site>/**` to **Redirect URLs** (plus `http://localhost:3000/**` for local
   development). Sign-up confirmation links and Google sign-in both send people back to an
   address on this list; anything else falls back to the Site URL.
2. **Sign-up emails**: Supabase's built-in email service only delivers to members of the
   Supabase organisation. For anyone else to sign up, either configure custom SMTP
   (Authentication → Emails), or turn off **Confirm email** (Authentication → Sign In / Providers →
   Email), which lets people sign up with an address they have not proven they own.

### Google sign-in

The **Continue with Google** button works once the Google provider is switched on; until then
it tells the visitor that Google sign-in is not available.

1. In the [Google Cloud console](https://console.cloud.google.com/auth/clients), create an
   OAuth client ID of type **Web application**.
   - **Authorized JavaScript origins**: the site's address (and `http://localhost:3000` for
     local development).
   - **Authorized redirect URIs**: `https://<project-ref>.supabase.co/auth/v1/callback`. The
     exact value is shown on the Supabase page in step 2.
2. In Supabase, open **Authentication → Sign In / Providers → Google**, enable it, and paste
   the client ID and client secret.
3. Make sure the site's address is on the Redirect URLs list described above.

While the Google app's audience is set to *Testing*, only the test users listed in the Google
Cloud console can sign in; publish the app to open it to everyone.

Someone who signs in with Google using the same address as their existing email-and-password
account lands in that same account, so their watchlist carries over.

## Deploying

Any host that runs Next.js works. Set the three environment variables above on the host, then
update the Supabase Site URL as described.

## End-to-end tests

[Playwright](https://playwright.dev) tests in `e2e/` click through the main flows in a real
browser: signing in and out, the watchlist, My services, Discover and the title pages.

Once, after `npm install`, download the browser the tests drive:

```bash
npx playwright install chromium
```

Then run the tests:

```bash
npm run test:e2e
```

By default they run against the deployed site. Set `BASE_URL` to test another copy of the app,
for example a preview deployment:

```bash
BASE_URL=https://my-preview.vercel.app npm run test:e2e
```

The tests need no account and never touch the real database: Supabase is replaced inside the
test browser by an in-memory stand-in (`e2e/fixtures.js`) that knows one user. The catalogue is
real, so the app under test must have `TMDB_API_KEY` set; the few tests that depend on
which service carries which title pin that answer down, because it changes from week to week.
Real sign-in, and the database's row level security, are therefore not covered.

Useful variations: `npx playwright test e2e/watchlist.spec.js` runs one file, `--headed` shows
the browser, and `--ui` opens Playwright's interactive runner.

## Project layout

```
e2e/                     Playwright end-to-end tests and their fake Supabase
src/app/                 pages and the /api catalogue routes
src/components/          UI; AppProvider holds the session, profile and watchlist
src/lib/catalog.ts       picks live TMDB data or the demo catalogue
src/lib/tmdb.ts          TMDB client (server only, cached)
src/lib/sample-data.ts   the demo catalogue
supabase/migrations/     database schema
```

This product uses the TMDB API but is not endorsed or certified by TMDB.
