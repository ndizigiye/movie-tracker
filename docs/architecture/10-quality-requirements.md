# 10. Quality Requirements

This section makes the quality goals from
[Introduction and Goals](01-introduction-and-goals.md) concrete as scenarios.

Nobody has written quality requirements for Movie Tracker down. Every
scenario below is therefore *derived from code*: it describes a mechanism that
exists in the repository and the behaviour that mechanism produces. Where the
README or a commit message states the intent behind a mechanism, the scenario
says so. A person who knows the intent should confirm, sharpen or drop each
one.

The repository defines no numeric targets (response times, availability,
load, browser support). The "Measure" column therefore states an observable
pass criterion, and quotes a number only where the code contains one.

> **Open question:** Which of these scenarios are real requirements, and what
> are the target values: acceptable response time for a page and for a
> catalogue request, acceptable age of availability data, expected number of
> users and watchlist size, required uptime?

## Quality tree

```mermaid
flowchart LR
    Q([Quality])
    Q --> P[Privacy of user data]
    Q --> C[TMDB credential stays on the server]
    Q --> I[Changes are not lost or reordered]
    Q --> O[Usable before fully configured]
    Q --> T[YouTube player only on request]
    Q --> R[Robust against catalogue failures]
    Q --> E[Efficient use of the catalogue]

    P --> P1["P-1 Rows of other accounts"]
    P --> P2[P-2 No session]
    P --> P3[P-3 Shared browser]
    C --> C1[C-1 Inspecting the browser]
    C --> C2[C-2 Upstream error]
    I --> I1[I-1 Rapid changes]
    I --> I2[I-2 Failed write]
    I --> I3[I-3 Same title twice]
    O --> O1[O-1 No TMDB key]
    O --> O2[O-2 No Supabase project]
    O --> O3[O-3 Google not enabled]
    O --> O4[O-4 Failed external sign-in]
    T --> T1[T-1 Trailer player]
    T --> T2[T-2 Trailer id]
    R --> R1[R-1 TMDB unavailable]
    R --> R2[R-2 One lookup fails]
    R --> R3[R-3 Malformed request]
    E --> E1[E-1 Repeated lookups]
    E --> E2[E-2 Typing a search]
    E --> E3[E-3 Long watchlist]
```

| Branch | Basis | Scenarios |
| --- | --- | --- |
| Privacy of user data | Quality goal in section 1; intent stated in the README | P-1 to P-3 |
| TMDB credential stays on the server | Quality goal in section 1; intent stated in the README and `.env.example` | C-1, C-2 |
| Changes are not lost or reordered | Quality goal in section 1; intent stated in a commit message and a code comment | I-1 to I-3 |
| Usable before fully configured | Quality goal in section 1; intent stated in the README and a commit message | O-1 to O-4 |
| YouTube player only on request | Quality goal in section 1; intent stated in a commit message and code comments | T-1, T-2 |
| Robust against catalogue failures | *Derived from code* only; not a stated goal | R-1 to R-3 |
| Efficient use of the catalogue | *Derived from code* only; not a stated goal | E-1 to E-3 |

## Scenarios

### Privacy of user data

| ID | Stimulus | Response | Measure | Where to see it |
| --- | --- | --- | --- | --- |
| P-1 | A signed-in user uses the Supabase Client, or the publishable key that ships to every browser, to read or change rows of another account. | Both tables have row level security enabled, each with one policy that covers every operation and admits only rows whose owner is the caller. The read of the watchlist in AppProvider carries no user filter of its own; the policy is what limits it. | No row of another account is returned, inserted, changed or deleted. | Database Schema (`supabase/migrations/`); `src/components/AppProvider.tsx` |
| P-2 | A request reaches the database without a signed-in session. | The policies are granted to the `authenticated` role only; there is no policy for any other role. | No profile or watchlist row is readable or writable without a session. | Database Schema |
| P-3 | Someone signs out on a browser that another person then uses. | On sign-out AppProvider resets profile and watchlist to empty defaults. Signing in with Google always shows the account chooser instead of silently reusing the last Google account. | After sign-out, none of the previous user's titles or services is shown; the next Google sign-in asks which account to use. | `src/components/AppProvider.tsx`; `src/components/AuthForm.tsx` |

### TMDB credential stays on the server

| ID | Stimulus | Response | Measure | Where to see it |
| --- | --- | --- | --- | --- |
| C-1 | Someone inspects everything their browser receives from a deployed instance. | `TMDB_API_KEY` is read in two places only, the Catalogue (to decide the data source) and the TMDB Client (to call TMDB). The TMDB Client is imported only by the Catalogue, and the Catalogue only by the Catalogue API routes. The browser reaches catalogue data through the API Client and `/api/*`, and loads artwork from TMDB's image host with no credential. | The value of `TMDB_API_KEY` appears in no response and in no script delivered to the browser. | `src/lib/catalog.ts`; `src/lib/tmdb.ts`; `src/lib/api.ts` |
| C-2 | TMDB rejects a request or cannot be reached. | The Catalogue API logs the error on the server and answers with a fixed message. | The response body contains the fixed message only, no upstream URL or error text. | `respond` in `src/lib/api-params.ts` |

### Changes are not lost or reordered

| ID | Stimulus | Response | Measure | Where to see it |
| --- | --- | --- | --- | --- |
| I-1 | The user makes several changes faster than the database answers, for example favourite then watched on one title, or ticking several services in a row. | Each change is shown at once. AppProvider sends the writes one after another through a single queue, and an update to a watchlist title sends only the columns that changed. Changes to the profile build on the latest value even before the next render. | At most one write is in flight per browser tab; when the queue is empty, the database holds the state the screen shows. | Write queue in `src/components/AppProvider.tsx` |
| I-2 | A write to the database fails. | The ErrorBanner says which action failed and why. AppProvider then reads profile and watchlist again and replaces what is on screen with the result. | After a failed write, the screen shows what the database holds, provided that second read succeeds. | `src/components/AppProvider.tsx`; `src/components/ErrorBanner.tsx` |
| I-3 | The same title is added twice, for example from two devices. | A uniqueness constraint over user, media type and TMDB id rejects the second row; AppProvider treats that rejection as success. | One row per title per user; no error is shown. | Database Schema; `addItem` in `src/components/AppProvider.tsx` |

The queue orders the writes of one browser tab. Nothing in the code orders
writes from two tabs or devices relative to each other, and profile and
watchlist are read when the user's session becomes known, not continuously.

### Usable before fully configured

| ID | Stimulus | Response | Measure | Where to see it |
| --- | --- | --- | --- | --- |
| O-1 | An operator starts the application without `TMDB_API_KEY`. | The Catalogue answers every Catalogue API route from the Demo Catalogue. Every response names its source, and the footer tells the user that a demo catalogue is in use. The Demo Catalogue is declared to use TMDB's ids, so a watchlist built on it stays valid after the key is set. | All four pages work with no TMDB configuration; setting the key requires no data migration. | `src/lib/catalog.ts`; `src/lib/sample-data.ts`; `src/components/Footer.tsx` |
| O-2 | The application runs without the two Supabase variables. | The Supabase Client reports that it is not configured. Instead of the sign-in form, the page names the two variables to set. | No crash; the message names both variables. Nothing beyond that message is usable, because every page is behind sign-in. | `src/lib/supabase.ts`; `src/components/AuthForm.tsx` |
| O-3 | A visitor presses "Continue with Google" on an instance whose Supabase project has not enabled the Google provider. | The Supabase Client first asks the Supabase project's auth settings whether the provider is on. If it is off, the form says so. If the check itself fails, sign-in goes ahead. | The visitor is not sent to the auth server's own error page for a disabled provider. | `isProviderEnabled` in `src/lib/supabase.ts`; `src/components/AuthForm.tsx` |
| O-4 | A sign-in that left the site (Google, or an emailed confirmation link) comes back with an error. | The form shows the reason given in the return address and then removes it from the address. | The reason is visible once; a reload shows a clean form. | `src/components/AuthForm.tsx` |

### YouTube player only on request

| ID | Stimulus | Response | Measure | Where to see it |
| --- | --- | --- | --- | --- |
| T-1 | A user opens a title page that has trailers. | The page shows a still frame with a play button. The YouTube player is created only when the user presses play or picks a trailer, and is loaded from YouTube's no-cookie domain. | No request to the player's domain before the user presses play. | `src/components/Trailers.tsx`; URL builders in `src/lib/api.ts` |
| T-2 | TMDB returns video entries for a title. | The TMDB Client keeps only entries hosted on YouTube whose id has the shape of a YouTube id, at most four per title. | No other value from TMDB's video data reaches an embed URL. | `pickTrailers` in `src/lib/tmdb.ts` |

T-1 covers the player only. The still frame is fetched from YouTube's image
host, and posters, backdrops and service logos from TMDB's image host, as
soon as the page shows them.

### Robust against catalogue failures

*Derived from code* only; not among the stated quality goals.

| ID | Stimulus | Response | Measure | Where to see it |
| --- | --- | --- | --- | --- |
| R-1 | TMDB answers with an error or cannot be reached while live data is in use. | The Catalogue API answers 502 with a fixed message. Discover and the title page show the message in place of results; a failed load of the service list shows in the ErrorBanner. The watchlist is still listed, because each stored row carries its own title, year and poster path; it is shown undivided with a note that availability could not be checked. | The user's own list stays visible and editable while TMDB is down. | `src/lib/api-params.ts`; `src/lib/use-loaded.ts`; `src/components/WatchlistView.tsx` |
| R-2 | The availability lookup fails for one title among many. | For the watchlist, the Catalogue leaves that title out of the answer, so "unknown" stays distinguishable from "not streaming anywhere". In search and browse results, the title is returned with no services. | One failed lookup never fails the whole request. | `getAvailability` in `src/lib/catalog.ts`; `withProviders` in `src/lib/tmdb.ts` |
| R-3 | A request to the Catalogue API carries malformed or oversized parameters. | An unknown media type or a non-numeric id for a title, and more than 200 titles in one availability request, are answered with 400. Otherwise invalid list entries are dropped, the search text is cut to 100 characters, lists of service ids to 50 entries, and an invalid country falls back to the default. A title TMDB does not know is answered as "not found", not as an error. | Apart from the search text, only a media type from the fixed set, numeric ids of at most nine digits and a two-letter country code reach the TMDB Client. | `src/lib/api-params.ts`; `src/lib/regions.ts`; `src/app/api/` |

### Efficient use of the catalogue

*Derived from code* only; not among the stated quality goals.

| ID | Stimulus | Response | Measure | Where to see it |
| --- | --- | --- | --- | --- |
| E-1 | The same catalogue data is asked for again. | Every lookup function of the TMDB Client is a cached function. Search, browse, title details and per-title availability use the framework's `hours` cache profile, the list of services per country the `days` profile. The Catalogue removes duplicates from and sorts the service ids before browsing, so the same set of services maps to one cache entry. | No target defined; the lifetime is whatever the named profiles mean in the installed framework version. | `src/lib/tmdb.ts`; `src/lib/catalog.ts`; `cacheComponents` in `next.config.ts` |
| E-2 | The user types in the search box. | A request is sent once typing has paused for 300 ms. A result that arrives for an earlier query is never shown under a later one. | One request per pause, not per keystroke. | `src/components/DiscoverView.tsx`; `src/lib/use-loaded.ts` |
| E-3 | The watchlist page is opened with a long list. | Availability is looked up only for titles still to watch, in requests of at most 150 titles (the route accepts 200). While the list changes, the previous answer for the same country stays on screen instead of a loading state. | No target defined; neither the size of a watchlist nor the number of TMDB requests per page view is bounded. | `fetchAvailability` in `src/lib/api.ts`; `src/app/api/availability/route.ts`; `src/components/WatchlistView.tsx` |

## Not specified

The repository holds no continuous integration and no monitoring, so none of
the scenarios above is checked automatically on a change. The end-to-end suite
(`e2e/`, run by hand, see
[Cross-cutting Concepts](08-crosscutting-concepts.md#813-automated-testing))
exercises the browser side of some of them against a fake Supabase: I-2 (a
failed write is reported and undone), O-3, O-4, T-1, the "not found" outcome
of R-3 on the title page, and the return to the sign-in screen in P-3. It
cannot check the scenarios that rest on the real database, on server
behaviour or on an application configured differently: P-1, P-2, I-3, C-1,
C-2, O-1, O-2, R-1, R-2 and E-1. No test asserts the remaining ones (I-1,
T-2, E-2, E-3). See
[Risks and Technical Debt](11-risks-and-technical-debt.md). Many controls in
`src/components/` carry ARIA state and labels, but no accessibility target is
stated.

> **Open question:** Is there an accessibility requirement (for example a
> WCAG level), and a set of browsers and devices the application must
> support?
