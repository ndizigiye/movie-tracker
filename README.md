# Movie Tracker

A personal watchlist for movies and series that knows which streaming services
you pay for. Add titles, tick your subscriptions (Netflix, Disney+, Videoland, …),
and the list splits into what is **ready to watch** on your services and what is not.

- **Watchlist** – to-watch and watched lists, favourites pinned to the top, filter by movies or series.
- **Discover** – search, or browse what is popular on your own services.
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
about 45 well-known titles with no artwork. Which service carries which title in the demo
is illustrative, not real. The demo uses real TMDB ids, so a watchlist built in demo mode
carries over.

Set `TMDB_API_KEY` to switch to live data: full search, posters, and current streaming
availability per country. Get a free key at https://www.themoviedb.org/settings/api. The key
stays on the server; the browser only talks to this app's `/api/*` routes.

### Supabase

The schema lives in `supabase/migrations/`. Two tables, each readable and writable only by
its owner:

- `profiles` – country and the ids of the streaming services the user subscribes to
- `watchlist_items` – one row per title, with status (`to_watch` / `watched`) and a favourite flag

Sign-in is email and password. Two settings in the Supabase dashboard matter before other
people can create accounts:

1. **Authentication → URL Configuration → Site URL**: set it to the deployed site's address, so
   the confirmation link in the sign-up email leads back to the site.
2. **Sign-up emails**: Supabase's built-in email service only delivers to members of the
   Supabase organisation. For anyone else to sign up, either configure custom SMTP
   (Authentication → Emails), or turn off **Confirm email** (Authentication → Sign In / Providers →
   Email), which lets people sign up with an address they have not proven they own.

## Deploying

Any host that runs Next.js works. Set the three environment variables above on the host, then
update the Supabase Site URL as described.

## Project layout

```
src/app/                 pages and the /api catalogue routes
src/components/          UI; AppProvider holds the session, profile and watchlist
src/lib/catalog.ts       picks live TMDB data or the demo catalogue
src/lib/tmdb.ts          TMDB client (server only, cached)
src/lib/sample-data.ts   the demo catalogue
supabase/migrations/     database schema
```

This product uses the TMDB API but is not endorsed or certified by TMDB.
