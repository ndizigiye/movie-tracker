# Feature Specification: New for Me Feed

<!--
  How to read this spec
  - IDs: US- user stories (story map number), FR- functional requirements,
    SC- acceptance scenarios, NFR- non-functional requirements, EC- edge cases,
    SUC- success criteria.
  - The Stories row in the Overview links this spec back to docs/product/story-map.md.
  - This spec describes behaviour and outcomes, not implementation.
  - Note for reviewers: the spec skill's template file (spec-template.md) was not
    available when this spec was written. The section structure follows the phases
    the skill describes. Re-align headings if the template turns up.
-->

## Overview

| Field      | Value                                             |
| ---------- | ------------------------------------------------- |
| Feature ID | 001                                               |
| Feature    | New for Me Feed                                   |
| Stories    | 001                                               |
| Activity   | Catch arrivals & departures                       |
| Status     | Draft                                             |
| Created    | 2026-12-03                                        |

## 1. Context

### 1.1 Problem Statement

The subscription juggler keeps titles on their watchlist that are not on any of their
services. When one of those titles arrives on a service they already pay for, nothing
tells them. The app only knows what is available right now, so a title that arrived
yesterday looks identical to one that has been there for years. The juggler finds out by
scrolling the whole list and happening to notice, or not at all, and the title may leave
again unwatched.

### 1.2 Goal

The juggler can open one place in the app and see which of their watchlist titles
recently arrived on the services they subscribe to, newest first, and start watching
from there.

### 1.3 Non-Goals

- Titles that become ready to watch because the juggler added a service, changed
  country, or added an already-available title to the watchlist. These are not arrivals.
- Alerts or emails about arrivals (stories 005–008).
- Titles leaving, where they moved to, and pinning (stories 002, 003 and 004, each with
  its own spec).
- Arrivals for rent or purchase. Only what counts as "ready to watch" today counts here:
  streaming included with a subscription, free, or free with ads.
- Arrivals of titles that are not on the juggler's watchlist.
- Arrivals that happened before this feature existed. The app has no history to look
  back on, so the feed starts empty and fills from the day it ships.
- A per-user setting for how long arrivals stay in the feed. The period is fixed at 30 days.

### 1.4 Terminology

| Term           | Meaning                                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Service        | A streaming service such as Netflix or Disney+. The code calls this a *provider*; the screens and this spec say *service*.          |
| Streamable     | A title can be watched on a service without paying per title: included with a subscription, free, or free with ads.                 |
| Ready to watch | A to-watch title that is streamable, in the user's country, on at least one service the user subscribes to.                         |
| Check          | One observation of which services a title is streamable on in a country.                                                            |
| Arrival        | The moment a to-watch title goes from not ready to watch to ready to watch because a service the user already subscribes to started carrying it. |
| Feed           | The "New for me" list of a user's arrivals from the last 30 days.                                                                   |

## 2. User Stories and Functional Requirements

### 2.1 User Stories

**US-001** — As a subscription juggler, I want to see a "new for me" feed of the
watchlist titles that just landed on my services, so that I notice them and watch them
while they are there.

### 2.2 Functional Requirements

| ID     | Requirement                                                                                                                                                         | Priority | Story  |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------ |
| FR-001 | The system shall check the streaming availability of every title on a user's to-watch list at least once every 24 hours, whether or not the user opens the app.      | Must     | US-001 |
| FR-002 | The system shall record an arrival when a to-watch title that was not ready to watch at the previous check is now streamable on a service the user subscribes to.    | Must     | US-001 |
| FR-003 | The system shall not record an arrival when a title becomes ready to watch because the user added a service, changed country, or just added the title to the watchlist. | Must  | US-001 |
| FR-004 | The system shall show a "New for me" feed, reachable from its own entry in the main navigation, listing the user's arrivals most recent first.                       | Must     | US-001 |
| FR-005 | The system shall show, for each arrival, the title, poster, the service or services it arrived on, and how long ago it arrived.                                      | Must     | US-001 |
| FR-006 | The system shall remove an arrival from the feed 30 days after it was recorded.                                                                                      | Must     | US-001 |
| FR-007 | The system shall remove an arrival from the feed when the user marks the title watched or removes it from the watchlist.                                             | Must     | US-001 |
| FR-008 | The system shall remove an arrival from the feed when the title is no longer ready to watch: immediately when the user drops the service, and once the departure is confirmed (FR-015) when the title leaves. | Must | US-001 |
| FR-009 | The system shall show an explanatory empty state when the feed has no arrivals.                                                                                      | Must     | US-001 |
| FR-010 | The system shall let the user open the title's page and mark the title watched directly from the feed.                                                               | Should   | US-001 |
| FR-011 | The system shall record a new arrival, with a new date, when a title that left the user's services comes back.                                                       | Should   | US-001 |
| FR-012 | The system shall show the number of arrivals the user has not yet seen on the "New for me" navigation entry, on every page.                                          | Should   | US-001 |
| FR-013 | The system shall let the user filter the feed by movies or series, like the watchlist.                                                                               | Could    | US-001 |
| FR-014 | The system shall show arrivals of titles the user already marked watched.                                                                                            | Won't    | US-001 |
| FR-015 | The system shall treat a title as having left a service only after two consecutive checks in which the service no longer carries it.                                 | Must     | US-001 |

## 3. Acceptance Scenarios

Sam is the subscription juggler in all scenarios.

```gherkin
Feature: New for me feed

  Background:
    Given Sam subscribes to Netflix and Disney+ in the Netherlands

  # FR-001, FR-002
  Scenario: SC-001 A to-watch title arrives on one of Sam's services
    Given "Dune" is on Sam's to-watch list and is not ready to watch
    When "Dune" becomes streamable on Netflix
    Then within 24 hours an arrival of "Dune" on Netflix is recorded for Sam
    And this happens even if Sam does not open the app

  # FR-002
  Scenario: SC-002 A title arrives on a service Sam does not have
    Given "Dune" is on Sam's to-watch list and is not ready to watch
    When "Dune" becomes streamable on Videoland only
    Then no arrival is recorded for Sam

  # FR-002
  Scenario: SC-003 A title Sam can already watch shows up on a second service
    Given "Dune" is on Sam's to-watch list and is ready to watch on Netflix
    When "Dune" also becomes streamable on Disney+
    Then no arrival is recorded for Sam

  # FR-003
  Scenario: SC-004 Adding a service does not create arrivals
    Given "Dune" is on Sam's to-watch list and is streamable on Videoland
    When Sam adds Videoland to their services
    Then "Dune" is ready to watch
    But no arrival is recorded for Sam

  # FR-003
  Scenario: SC-005 Adding an already-available title does not create an arrival
    Given "Dune" is streamable on Netflix
    When Sam adds "Dune" to their to-watch list
    Then no arrival is recorded for Sam

  # FR-003
  Scenario: SC-006 Changing country does not create arrivals
    Given "Dune" is on Sam's to-watch list and is not ready to watch in the Netherlands
    And "Dune" is streamable on Netflix in Belgium
    When Sam changes their country to Belgium
    Then no arrival is recorded for Sam

  # FR-004, FR-005
  Scenario: SC-007 Sam opens the feed
    Given "Dune" arrived on Netflix 3 days ago
    And "Andor" arrived on Disney+ today
    When Sam opens "New for me" from the navigation
    Then Sam sees "Andor" above "Dune"
    And each entry shows its poster, title, service and how long ago it arrived

  # FR-005
  Scenario: SC-008 A title arrives on two of Sam's services at once
    Given "Dune" is on Sam's to-watch list and is not ready to watch
    When "Dune" becomes streamable on Netflix and Disney+ in the same check
    Then the feed shows "Dune" once, with both Netflix and Disney+

  # FR-006
  Scenario: SC-009 An arrival expires after 30 days
    Given "Dune" arrived on Netflix 30 days ago
    When Sam opens "New for me"
    Then "Dune" is not in the feed
    But "Dune" is still on Sam's watchlist as ready to watch

  # FR-007
  Scenario: SC-010 Marking a title watched removes it from the feed
    Given "Dune" is in Sam's feed
    When Sam marks "Dune" as watched
    Then "Dune" is no longer in the feed

  # FR-007
  Scenario: SC-011 Removing a title from the watchlist removes it from the feed
    Given "Dune" is in Sam's feed
    When Sam removes "Dune" from their watchlist
    Then "Dune" is no longer in the feed

  # FR-008, FR-015
  Scenario: SC-012 A title leaves again before Sam watched it
    Given "Dune" is in Sam's feed, arrived on Netflix
    When two consecutive checks find that Netflix no longer carries "Dune"
    Then "Dune" is no longer in the feed

  # FR-008
  Scenario: SC-013 Sam drops the service a title arrived on
    Given "Dune" is in Sam's feed, arrived on Netflix
    When Sam removes Netflix from their services
    Then "Dune" is no longer in the feed
    And "Dune" does not return to the feed if Sam adds Netflix again

  # FR-009
  Scenario: SC-014 Nothing has arrived
    Given Sam has no arrivals in the last 30 days
    When Sam opens "New for me"
    Then Sam sees a message that nothing new has arrived on their services
    And the message explains that arrivals appear here for 30 days

  # FR-010
  Scenario: SC-015 Acting on an arrival from the feed
    Given "Dune" is in Sam's feed
    When Sam selects "Dune"
    Then Sam sees the title page for "Dune"
    And Sam can mark "Dune" as watched from the feed without opening the title page

  # FR-011
  Scenario: SC-016 A title comes back after leaving
    Given "Dune" arrived on Netflix 50 days ago and its departure was later confirmed
    When "Dune" becomes streamable on Netflix again
    Then a new arrival of "Dune" is recorded with today's date
    And "Dune" appears at the top of Sam's feed

  # FR-012
  Scenario: SC-017 Unseen arrivals are counted in the navigation
    Given 2 titles arrived since Sam last opened "New for me"
    When Sam opens any page of the app
    Then the "New for me" navigation entry shows the number 2

  # FR-012
  Scenario: SC-018 Opening the feed clears the count
    Given the "New for me" navigation entry shows the number 2
    When Sam opens "New for me"
    Then the navigation entry no longer shows a number
    And both titles are still in the feed

  # FR-013
  Scenario: SC-019 Filtering the feed
    Given a movie and a series are in Sam's feed
    When Sam filters the feed by series
    Then Sam sees only the series

  # FR-015
  Scenario: SC-020 An arrival survives a one-check gap in the data
    Given "Dune" is in Sam's feed, arrived on Netflix 3 days ago
    When one check finds that Netflix does not carry "Dune"
    And the next check finds that Netflix carries "Dune" again
    Then "Dune" is still in the feed
    And it still shows that it arrived 3 days ago

  # FR-015, FR-002
  Scenario: SC-021 A long-available title does not become a false arrival
    Given "Dune" is on Sam's to-watch list and has been ready to watch on Netflix for a year
    When one check finds that Netflix does not carry "Dune"
    And the next check finds that Netflix carries "Dune" again
    Then no arrival is recorded for Sam
```

Decisions captured by these scenarios:

- **"Seen" means the user opened the feed** (SC-018). Opening it clears the count for
  everything in it at once. There is no per-title "mark as seen".
- **Re-adding a service never creates arrivals** (SC-013).
- **A title leaving is silent here** (SC-012). Telling the user that a title left is
  story 002's concern.

## 4. Domain Model

### 4.1 Existing Concepts

| Concept        | Meaning                                                                              |
| -------------- | ------------------------------------------------------------------------------------ |
| Watchlist item | A title on a user's list, with status *to watch* or *watched*.                       |
| Profile        | A user's country and the services they subscribe to.                                 |
| Ready to watch | Derived, not stored. See 1.4.                                                        |

### 4.2 Entities

**Availability record** — what the system last observed about a title in a country.
Shared by all users: it describes the catalogue, not a person. Unique per title and country.

| Attribute           | Type               | Constraints                                                                                                   |
| ------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------- |
| title               | Title reference    | required                                                                                                      |
| country             | country code       | required                                                                                                      |
| services            | set of service IDs | services the title counts as streamable on; a service stays in this set until its departure is confirmed; may be empty |
| absent once         | set of service IDs | subset of *services*: those the latest check did not find                                                     |
| checked at          | datetime           | required; time of the latest successful check                                                                 |
| previous services   | set of service IDs | *services* as it stood before the latest check; absent after the first check                                  |
| previous checked at | datetime           | absent after the first check                                                                                  |

**Arrival** — the record that a title became ready to watch for one user.

| Attribute     | Type               | Constraints                                                                           |
| ------------- | ------------------ | ------------------------------------------------------------------------------------- |
| id            | UUID               | required                                                                              |
| user          | reference to user  | required                                                                              |
| title         | Title reference    | required                                                                              |
| country       | country code       | required; the user's country when the arrival was recorded                            |
| services      | set of service IDs | required, not empty; the user's services the title arrived on                         |
| arrived at    | datetime           | required; time of the check that found it; never changes                              |
| closed at     | datetime           | empty while the arrival is open                                                       |
| closed reason | enum               | expired, watched, removed from watchlist, no longer ready, country changed; required when closed |

**Profile** gains one attribute:

| Attribute           | Type     | Constraints                                  |
| ------------------- | -------- | -------------------------------------------- |
| feed last opened at | datetime | empty until the user first opens the feed    |

### 4.3 Value Objects

**Title reference** — media type (movie or series) plus catalogue ID. This is how the
app already identifies a title.

### 4.4 Relationships

- A user has many arrivals; an arrival belongs to exactly one user.
- An arrival refers to one title, which is on that user's to-watch list when the arrival
  is recorded.
- An availability record is found by title and country, and is compared against a
  user's profile to decide whether something arrived for them.

### 4.5 Domain Rules and Invariants

1. **What makes an arrival.** An arrival is recorded for a user when, between two
   consecutive checks of a title in the user's country, the title went from being on
   none of the user's current services to being on at least one. The comparison is
   between *previous services* and *services* of the availability record.
2. **No history, no arrival.** The first check of a title in a country only sets the
   baseline. It never produces arrivals.
3. **On the list first.** A title must have been on the user's to-watch list before the
   earlier of the two checks. A title added in between is not an arrival.
4. **One at a time.** A user has at most one open arrival per title.
5. **Closing is permanent.** A closed arrival never reopens. A title returns to the feed
   only through a new arrival with a new date. This holds when the user moves a watched
   title back to to-watch and when they re-add a dropped service.
6. **In the feed** means: open, and arrived less than 30 days ago.
7. **Unseen** means: in the feed, and arrived after the user last opened the feed.
8. **Arrival services are the user's.** The services on an arrival are always ones the
   user subscribed to when it was recorded.
9. **Confirmed departures only.** A service is removed from an availability record's
   *services* only after two consecutive checks without it. A service missing from one
   check is listed under *absent once* and still counts as carrying the title.
10. **Arrivals belong to a country.** When the user changes country, all their open
    arrivals are closed with reason *country changed*.
11. **Unknown is not gone.** A check that fails or returns nothing for a title changes
    neither the availability record nor any arrival.

## 5. Non-Functional Requirements and Edge Cases

### 5.1 Non-Functional Requirements

No project-wide quality requirements are documented yet; these are specific to this feature.

| ID      | Category      | Requirement                                                                                                                                                              |
| ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-001 | Performance   | The feed and the unseen count shall be served from recorded arrivals, without contacting the catalogue source, and respond in under 500 ms at p95.                       |
| NFR-002 | Freshness     | An arrival shall be recorded within 24 hours of the catalogue source first reporting the title on the service.                                                           |
| NFR-003 | Security      | A user shall only be able to read their own arrivals, and shall not be able to create or alter arrivals or availability records. Only the system writes them.            |
| NFR-004 | Reliability   | A failed or missing lookup shall be treated as "unknown", never as "the title left". It shall neither create nor close an arrival.                                       |
| NFR-005 | Reliability   | Running the availability check more than once over the same data shall produce no duplicate arrivals and shall not count as a second consecutive absence.                |
| NFR-006 | Scale         | The feature is sized for a handful of users. Each title shall be checked once per country per cycle, however many watchlists it is on, and a full cycle shall complete within 15 minutes for 2,000 distinct title-and-country pairs. |
| NFR-007 | Accessibility | The unseen count shall be available to screen readers as text, for example "New for me, 2 new".                                                                          |

### 5.2 Edge Cases

| ID     | Situation                                                                       | Expected behaviour                                                                                                                              |
| ------ | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-001 | The catalogue source is down for a whole check cycle.                           | Nothing is recorded or closed. The next successful check compares against the last successful one, so the arrival is still found, dated when it was noticed. |
| EC-002 | The lookup fails for one title only.                                            | That title is skipped this cycle; all others proceed.                                                                                           |
| EC-003 | A title is added to the watchlist and arrives before its next check.            | Not an arrival (rule 3). It shows as ready to watch on the watchlist only.                                                                      |
| EC-004 | The user has no services selected.                                              | Empty state that points to "My services".                                                                                                       |
| EC-005 | The user's to-watch list is empty.                                              | Empty state that points to Discover.                                                                                                            |
| EC-006 | The app runs on the built-in demo catalogue.                                    | Availability never changes, so there are no arrivals. The empty state says the demo catalogue does not change.                                  |
| EC-007 | The watchlist has more than 200 titles.                                         | Every title is checked; no title is skipped because of list size.                                                                               |
| EC-008 | The user marks a title watched at the moment its arrival is being recorded.     | The title never appears in the feed, whichever happens first.                                                                                   |
| EC-009 | The user is away for more than 30 days.                                         | Arrivals expire unseen. The unseen count only counts arrivals still in the feed.                                                                |
| EC-010 | The feed is opened on one device while another shows a count.                   | The other device shows no count the next time it loads a page.                                                                                  |
| EC-011 | The catalogue source no longer knows the title.                                 | Treated as unknown (NFR-004); an open arrival expires normally after 30 days.                                                                   |
| EC-012 | A service is renamed or merged and gets a new identity in the catalogue.        | No arrivals are recorded for the new identity until the user selects it. Migrating subscriptions is out of scope.                               |
| EC-013 | The user deletes their account.                                                 | Their arrivals are deleted with it.                                                                                                             |
| EC-014 | The arrival is noticed later than it really happened.                           | The feed shows relative age ("today", "3 days ago") based on when it was noticed, and never claims an exact arrival date.                       |
| EC-015 | A title really left; the first check without it has run, the second has not.    | The title stays in the feed and on the watchlist as ready to watch for up to one more cycle. This delay is the accepted cost of FR-015.         |
| EC-016 | A title is missing from one of the user's services for one check but is still on another. | Nothing changes for the user; the title was and remains ready to watch.                                                               |

## 6. Success Criteria

| ID      | Criterion                                                                                                                                                             |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SUC-001 | Every to-watch title that starts streaming on a service the juggler subscribes to appears in their feed within 24 hours of the catalogue source reporting it.         |
| SUC-002 | No feed entry is caused by adding a service, changing country, adding an already-available title, or a one-check gap in the availability data.                        |
| SUC-003 | From any page, the juggler can tell whether something new arrived without opening the feed or scrolling the watchlist.                                                |
| SUC-004 | The juggler can go from a feed entry to the title's page, or mark it watched, in one action.                                                                          |
| SUC-005 | The feed never contains an arrival older than 30 days, a watched title, or a title whose departure has been confirmed.                                                |

## 7. Dependencies and Constraints

| Type       | Item                                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dependency | The existing watchlist, "My services" and accounts features. Arrivals are derived from the to-watch list and the profile.                                                                         |
| Dependency | The catalogue source (TMDB, with availability supplied by JustWatch). It reports current availability only, with no history and no arrival dates, so this feature builds its own history from the day it ships. |
| Constraint | FR-001 requires checks to run on a schedule, independently of anyone visiting the app. The README currently states that any host that runs Next.js works; the host or the backend must now also be able to run scheduled work. |
| Constraint | The catalogue source limits how often it may be queried. NFR-006 (one check per title and country per cycle) keeps the load proportional to distinct titles, not to users.                        |
| Constraint | Availability data can lag behind the services themselves and can flicker. FR-015 and EC-014 exist because of this.                                                                                |
| Downstream | Stories 002 and 003 (leaving and moved titles) are expected to build on the availability record. Stories 005–007 (alerts and digest) are expected to build on arrivals.                           |

## 8. Architecture References

The project has no arc42 documentation. The relevant existing material is:

| Reference                                                         | Relevance                                                                                                         |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `README.md`, "Movie data"                                         | Live catalogue versus demo catalogue (EC-006).                                                                    |
| `README.md`, "Supabase"                                           | Existing storage and the rule that each user reads and writes only their own rows (NFR-003).                      |
| `src/lib/catalog.ts`, `getAvailability`                           | Already distinguishes "unknown" (lookup failed) from "not streaming anywhere" (NFR-004, rule 11).                 |
| `src/lib/tmdb.ts`                                                 | Defines streamable as subscription, free, or free with ads (1.4).                                                 |
| `src/lib/types.ts`                                                | Existing vocabulary: watchlist item, profile, provider, media type, title key.                                    |
| `supabase/migrations/20261203095740_init_profiles_and_watchlist.sql` | Current data model that the entities in section 4 extend.                                                      |
| `src/components/Header.tsx`                                       | Main navigation that gains the "New for me" entry and count (FR-004, FR-012).                                     |
| `AGENTS.md`                                                       | The installed Next.js differs from earlier versions; read its bundled docs before implementing.                   |

## 9. Open Questions

None on behaviour. One process note: the spec template referenced by the spec skill was
not available, so the headings in this file may need re-aligning once it is.

<!--
  Completion checklist
  [x] Overview lists every story map number this spec covers (001)
  [x] Problem statement, goal and non-goals agreed with the user
  [x] One user story per story map story, using the story map number as ID
  [x] Every functional requirement is independently testable, prioritised and traced to a story
  [x] Every Must and Should requirement has at least one acceptance scenario
  [x] Requirements with meaningful failure modes have an edge-case scenario or EC entry
  [x] Domain model covers entities, value objects, relationships and invariants
  [x] Non-functional requirements are measurable
  [x] Success criteria are measurable and technology-agnostic
  [x] Dependencies and constraints listed
  [x] No [NEEDS CLARIFICATION] markers remain
  [ ] Headings verified against spec-template.md (template not available)
-->
