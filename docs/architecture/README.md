# Movie Tracker architecture documentation

This directory describes the architecture of Movie Tracker, following the
[arc42](https://arc42.org) template: one file per section.

**Reflects commit `e0adc3e` (2026-12-03).** Facts were taken from the code at
that commit. Goals, stakeholders and the reasons behind decisions were taken
from the README, commit messages and code comments where those state them;
everything else of that kind is marked in the text as an **Open question**
for a person to answer.

| # | Section | What it covers |
| --- | --- | --- |
| 1 | [Introduction and Goals](01-introduction-and-goals.md) | What Movie Tracker does, its quality goals and its stakeholders |
| 2 | [Architecture Constraints](02-architecture-constraints.md) | Versions, services, tooling rules and third-party terms a change has to work within |
| 3 | [Context and Scope](03-context-and-scope.md) | The user, Supabase, TMDB, Google and YouTube, and what is exchanged with each |
| 4 | [Solution Strategy](04-solution-strategy.md) | The technology choices and the two data paths: account data and catalogue data |
| 5 | [Building Block View](05-building-block-view.md) | The building blocks, their responsibilities, and where each one lives and runs |
| 6 | [Runtime View](06-runtime-view.md) | Six scenarios as sequence diagrams, from opening the app to playing a trailer |
| 7 | [Deployment View](07-deployment-view.md) | What the code requires of a host, the environments and the configuration |
| 8 | [Cross-cutting Concepts](08-crosscutting-concepts.md) | Domain model, authorisation, optimistic writes, caching, error handling, automated testing and more |
| 9 | [Architecture Decisions](09-architecture-decisions.md) | Eleven decision records reconstructed from the code and its history |
| 10 | [Quality Requirements](10-quality-requirements.md) | The quality goals as a quality tree and testable scenarios |
| 11 | [Risks and Technical Debt](11-risks-and-technical-debt.md) | Known risks and debts in priority order, each with its evidence |
| 12 | [Glossary](12-glossary.md) | Domain and technical terms, with the names used in code and interface |

## Keeping it current

Run the `update-arc42` skill (`/update-arc42`) after a change that alters the
structure, the dependencies, the data model, the deployment or an external
integration. It checks every section against the code and edits only what is
no longer true. To update some sections only, name them: `/update-arc42 5 7`.
