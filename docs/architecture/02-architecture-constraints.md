# 2. Architecture Constraints

This section lists what a change to Movie Tracker has to work within: the
versions and services the repository is tied to, the rules its tooling
enforces, and the terms of the third parties it depends on. Why these
technologies were picked is recorded in
[Architecture Decisions](09-architecture-decisions.md).

> **Open question:** Were Next.js, Supabase and TMDB imposed from outside (an
> existing account, a hosting plan, a personal standard) or freely chosen? The
> repository does not say. They are listed here because the code is now bound to
> them, not because someone is known to have mandated them.

## Technical constraints

| Constraint | Where it is set | What it means for the code |
| --- | --- | --- |
| Next.js 16.5.0 with the App Router, React 19.3.1 | `package.json` (exact versions), `package-lock.json` | Pages, the Catalogue API and the build all follow this framework version. `AGENTS.md` warns that it differs from earlier Next.js versions (see [Conventions](#conventions)). |
| Component caching and partial prefetching are switched on | `next.config.ts` (`cacheComponents`, `partialPrefetching`) | Server code that should be cached is marked explicitly, as the TMDB Client does, and parts of a page that depend on the request sit inside a `Suspense` boundary. See [Cross-cutting Concepts](08-crosscutting-concepts.md). |
| TypeScript 5 (5.9.3 locked) | `package.json`, `tsconfig.json` | All source is TypeScript; the compiler only type-checks (`noEmit`), the framework produces the output. |
| Tailwind CSS 4.3.3, loaded through `@tailwindcss/turbopack` | `package.json`, `next.config.ts`, `src/app/globals.css` | Styling is utility classes plus the theme tokens in `globals.css`. The loader is registered as a Turbopack rule and there is no PostCSS configuration, so styles are only processed when the build runs on Turbopack. |
| npm as package manager | `package-lock.json` (lockfile version 3) | Dependencies are installed and locked with npm. |
| Node.js version is not pinned by the repository | no `engines` field, no version file | The locked packages set the floor themselves: `next` requires Node 20.9 or later, `eslint` 20.19, 22.13 or 24 and later, and `@supabase/supabase-js` 22 or later. |
| Supabase for sign-in and storage | `@supabase/supabase-js` ^2.120.0, `src/lib/supabase.ts`, `supabase/migrations/` | The only Supabase credentials in the configuration are the public project URL and publishable key, used by the Supabase Client in the browser. The application has no privileged database access, so every access rule has to be a row level security policy in the Database Schema. |
| TMDB API as the only live catalogue source | `src/lib/tmdb.ts`, `.env.example` (`TMDB_API_KEY`) | The key is read on the server only. The browser gets catalogue data through the Catalogue API and loads artwork directly from TMDB's image host. Without a key the Catalogue falls back to the Demo Catalogue. |
| Schema changes are SQL migrations | `supabase/migrations/` | The Database Schema is changed by adding a migration file, not by editing tables by hand. |
| Playwright for end-to-end tests | `@playwright/test` ^1.63.0 (development dependency), `playwright.config.js`, `e2e/` | The tests are plain JavaScript and run in Chromium only. The browser is not installed by `npm install`; it is downloaded once with `npx playwright install chromium`. See [Cross-cutting Concepts](08-crosscutting-concepts.md#813-automated-testing). |

Configuration variables and what a host must provide are described in the
[Deployment View](07-deployment-view.md).

## Organisational constraints

What the repository shows:

- **Team.** The git history shows one maintainer account. Feature commits are
  authored by an AI coding agent on branches and merged by the maintainer
  through pull requests.
- **Process.** There is no CI configuration, no unit test suite and no
  formatter configuration. The checks are `npm run lint`, `npm run build` and
  the end-to-end suite (`npm run test:e2e`), and nothing runs them
  automatically.
- **Hosting.** No deployment configuration is checked in. The README states
  that any host that runs Next.js works.

> **Open question:** Is there a schedule, a budget (for example staying within
> the free tiers of Supabase and TMDB) or a required hosting platform?

> **Open question:** Is review by the maintainer before merging a rule, or just
> how the work has happened so far?

## Conventions

| Convention | Where it is set | Content |
| --- | --- | --- |
| Compiler strictness | `tsconfig.json` | `strict` is on. Modules are resolved in bundler mode, and `@/*` is an alias for `src/*`. |
| Lint rules | `eslint.config.mjs` | ESLint 10 flat configuration with the `core-web-vitals` and `typescript` rule sets of `eslint-config-next`. One rule is turned off: `@next/next/no-img-element`, because posters and logos come pre-sized from TMDB's image host and are shown with plain `img` elements. |
| Agent guidelines | `AGENTS.md` | Coding agents must read the Next.js guides shipped in `node_modules/next/dist/docs/` before writing code and must heed deprecation notices, because this framework version differs from older ones. The file states that it is generated and re-added by `next dev`, so it stays committed. Upgrade reminders printed by the Next.js CLI are to be followed unless the user declines an upgrade. |
| Documentation | `.claude/skills/update-arc42/` | This architecture documentation follows arc42, one file per section, and is brought in line with the code by the `update-arc42` skill. |
| Secrets stay out of the repository | `.gitignore`, `.env.example` | All `.env*` files except `.env.example` are ignored by git. Variables prefixed `NEXT_PUBLIC_` are shipped to the browser and must hold public values only. |

## Licences and third-party terms

**Own licence.** The repository contains no licence file, and `package.json`
marks the package as `private`.

> **Open question:** Under which licence, if any, is Movie Tracker meant to be
> shared?

**Dependencies.** According to `package-lock.json`, almost all locked packages
are under MIT, ISC, BSD or Apache-2.0 licences. The exceptions are the optional
`sharp` image binaries that `next` pulls in (LGPL-3.0-or-later),
`caniuse-lite` (CC-BY-4.0), and the development-only packages `lightningcss`
and `axe-core` (MPL-2.0).

**External services.**

| Service | Constraint visible in the repository |
| --- | --- |
| TMDB API | The notice "This product uses the TMDB API but is not endorsed or certified by TMDB" appears in the README and, when live data is in use, in the page footer (`src/components/Footer.tsx`). |
| JustWatch | Streaming availability reaches the system through TMDB but originates from JustWatch. The footer credits JustWatch whenever live data is shown. |
| Supabase | Per the README, Supabase's built-in email service delivers only to members of the Supabase organisation. Sign-up by anyone else needs custom SMTP or email confirmation turned off. Redirect addresses must be on the project's allow list. |
| Google | Per the README, while the Google OAuth app's audience is set to *Testing*, only listed test users can sign in. |
| YouTube | Trailers play in YouTube's embedded player on its no-cookie domain, and still images come from YouTube's image host (`src/lib/api.ts`). Both are loaded by the browser. |

> **Open question:** Which TMDB, JustWatch and YouTube terms of use apply to
> the intended use (private, shared with friends, public), and do they limit
> request rates, caching duration or commercial use? The repository carries the
> attribution notices but no record of the terms that were accepted.
