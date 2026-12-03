# 1. Introduction and Goals

Movie Tracker is a personal watchlist for movies and series that knows which
streaming services the user subscribes to. The user adds titles, ticks their
subscriptions, and the list splits into what is ready to watch on those
services and what is not.

## Requirements overview

Everything in the application is behind sign-in: all four pages render the
sign-in form until a user has a session (`src/components/SignedIn.tsx`).

| Feature | What the user can do | Page |
| --- | --- | --- |
| Watchlist | Keep a *To watch* and a *Watched* list, mark titles as favourite (favourites sort to the top), filter by movies or series, and remove titles. Once services are chosen, the to-watch list is divided into *Ready to watch* and *Not on your services*. | `/` |
| Discover | Search the catalogue by title, or browse popular titles, optionally restricted to the user's own services. Titles are added to or removed from the watchlist directly from the results. | `/discover` |
| Title page | See a title's details, where it can be streamed, rented or bought in the user's country, and its trailers. Add it, mark it watched or favourite, or remove it. | `/title/[type]/[id]` |
| My services | Choose a country and tick the streaming services subscribed to. Changing country clears the selection, because services differ per country. | `/services` |
| Accounts | Create an account or sign in with email and password, or continue with a Google account. Each account has its own watchlist and settings, stored centrally, so they are available on every device the user signs in from. | sign-in form on every page |

Two further properties shape the requirements:

- **Demo mode.** Without the optional `TMDB_API_KEY` the application runs on
  the Demo Catalogue (`src/lib/sample-data.ts`): a small built-in set of
  titles and services without artwork or trailers, whose availability
  information is illustrative. The footer tells the user which catalogue is
  in use. With the key set, titles, artwork, trailers and availability per
  country come from the TMDB API.
- **Availability is per country.** Every catalogue request carries the user's
  country, chosen from a built-in list (`src/lib/regions.ts`).

The user interface is in English only.

The external systems involved are described in
[Context and Scope](03-context-and-scope.md), the building blocks behind the
pages in the [Building Block View](05-building-block-view.md).

## Quality goals

No quality goals have been written down by the people responsible for the
system. The goals below are the ones the README, the commit messages and
comments in the code explicitly argue for; the order is not a confirmed
priority. [Quality Requirements](10-quality-requirements.md) makes them
concrete.

| Goal | What it means here | Stated in |
| --- | --- | --- |
| Each user's data is private | A profile and a watchlist can be read and written only by the account that owns them. | README ("readable and writable only by its owner"); row level security policies in `supabase/migrations/` |
| The TMDB credential stays on the server | The browser talks only to the application's own Catalogue API, never to TMDB with the key. | README; `.env.example` |
| Changes are not lost or reordered | Rapid changes to the watchlist or settings must end up stored in the order the user made them, and the screen must not show a state the database does not hold. | Commit "Build the movie and series watchlist app"; comment on the write queue in `src/components/AppProvider.tsx` |
| Usable before it is fully configured | The application runs without a TMDB key, and explains what is missing instead of failing when Supabase or the Google provider is not set up. | README ("Movie data", "Google sign-in"); commit "Add sign-in with Google" |
| The YouTube player is loaded only on request | The YouTube player is loaded only when the user presses play, and from YouTube's no-cookie domain. | Commit "Add trailers to the movie and series detail page"; comments in `src/components/Trailers.tsx` and `src/lib/api.ts` |

> **Open question:** Are these the quality goals the owners would name, and
> in which order of priority? Goals such as performance, accessibility or
> availability are not stated anywhere in the repository.

## Stakeholders

| Role | Expectation | Source |
| --- | --- | --- |
| End user | One watchlist for movies and series that shows what can be watched now on the services already paid for; an own account whose list is the same on every device. | README; sign-in screen text in `src/components/SignedIn.tsx` |
| Operator (whoever deploys an instance) | Can run the application on any host that runs Next.js with three environment variables, set up Supabase and optionally Google sign-in by following the README, and try it without a TMDB key. | README ("Configuration", "Supabase", "Google sign-in", "Deploying") |
| Developers and coding agents | A small codebase with a documented layout, and repository instructions to follow when changing it (`AGENTS.md`). | README ("Project layout"); `AGENTS.md` |
| TMDB (and JustWatch as the source of availability data) | Attribution: the application states that it uses the TMDB API without being endorsed or certified by TMDB, and credits JustWatch for availability. | README; `src/components/Footer.tsx` |

> **Open question:** Who owns and operates the system, and who is the
> intended audience: a single household, invited people, or the general
> public? The README says "personal watchlist" and also "everyone signs in
> and gets their own list"; a comment in `src/components/AuthForm.tsx`
> mentions households sharing a browser.

> **Open question:** Are there stakeholders besides those above, for example
> someone responsible for privacy or for the cost of the hosted services?
