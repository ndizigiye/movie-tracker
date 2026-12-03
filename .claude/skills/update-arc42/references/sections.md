# arc42 section guide

Read "Writing rules" and "Report", then the part for your section.

- [Writing rules](#writing-rules)
- [Report](#report)
- Sections: [1](#1-introduction-and-goals) [2](#2-architecture-constraints)
  [3](#3-context-and-scope) [4](#4-solution-strategy)
  [5](#5-building-block-view) [6](#6-runtime-view) [7](#7-deployment-view)
  [8](#8-cross-cutting-concepts) [9](#9-architecture-decisions)
  [10](#10-quality-requirements) [11](#11-risks-and-technical-debt)
  [12](#12-glossary)

## Writing rules

**Facts come from the code.** Check every factual statement in the existing
section against the repository. Correct what is no longer true, remove what no
longer exists, add what is missing. The README and comments are leads, not
proof: when they disagree with the code, the code wins.

**Intent does not come from the code.** Goals, stakeholders, quality
priorities and the reasons behind decisions cannot be read from source files.
Keep what people wrote about these unless the code contradicts it. Where such
content is missing, write what the README, commit messages or comments
actually support, and mark the rest as an open question:

```markdown
> **Open question:** Who besides the end user has a stake in this system?
```

An invented stakeholder or quality goal looks as authoritative as a real one,
and nobody rechecks it. A visible gap gets filled in by someone who knows.

**Edit, do not rewrite.** Leave paragraphs that are still true exactly as they
are. Reviewers read the diff, and a diff that shows only real changes is the
difference between a documentation update people trust and one they skim.

**Stay at architecture level.** Name building blocks and point at paths
(`src/lib/catalog.ts`); do not paste code or list every file. If a sentence
would have to change with every ordinary commit, it is too detailed.

**Describe what is there.** Do not describe how a framework or service behaves
from memory. Look at how this repository uses it, at the installed version,
and at any instructions for agents in the repository root.

**Diagrams in Mermaid.** They render on GitHub and diff as text. Follow every
diagram with a table or a few lines explaining its elements, since a box with a
name explains nothing by itself.

**Link, do not duplicate.** When another section owns a topic, link to its
file (`[Deployment View](07-deployment-view.md)`) and keep one sentence here.

**Use the names in the shared brief** for building blocks and external
systems, so the sections agree with each other.

**A short section is fine.** arc42 is a cabinet with drawers, not a form to
fill in. If a section does not apply, say so in a sentence and say why.

**Never write secret values.** Document the names of configuration variables
and what they are for, nothing more.

**No dates in the section.** The index records which commit the documentation
reflects.

Start the file with a level-one heading: `# <number>. <Title>`.

## Report

Reply with this and nothing else:

```
Section: <number> <title>
Status: updated | created | unchanged
Changes:
- <what you changed, one line each>
Open questions:
- <what only a person can answer>
For other sections:
- <section number>: <fact, term, risk or decision that belongs there>
```

Write "none" under a heading that has nothing.

---

## 1. Introduction and Goals

**Contains:** a short requirements overview (what the system does for whom),
the three to five most important quality goals, and the stakeholders with what
each expects.

**Evidence:** README, the user-facing entry points (pages, routes, commands),
the package description.

**Watch for:** features listed that no longer exist, features that exist and
are not mentioned. Quality goals and stakeholders are intent: keep, or flag.

## 2. Architecture Constraints

**Contains:** what the team is not free to choose. Technical (runtime,
framework and language versions, mandated services), organisational (team,
process, schedule), and conventions (lint rules, compiler strictness, coding
and agent guidelines), plus licences and third-party terms of use.

**Evidence:** dependency manifest and lockfile, compiler and linter config,
CI config, licence files, attribution or terms notices in the README.

**Watch for:** version numbers that have moved on. Distinguish a constraint
(imposed) from a decision (chosen); decisions belong in section 9.

## 3. Context and Scope

**Contains:** the system as a black box. Business context: each user role and
external system, and what is exchanged with it. Technical context: the
channels and protocols those exchanges use. One context diagram.

**Evidence:** outbound HTTP clients and SDKs, authentication providers,
environment variables, webhooks, anything imported that talks to a network.

**Watch for:** every external system the code talks to appears, and none that
has been removed still does. State which side holds each credential.

## 4. Solution Strategy

**Contains:** the handful of fundamental choices that shape everything else:
technology, top-level decomposition, and how the main quality goals are
reached. A table of goal to approach works well. Keep it to a page.

**Evidence:** the stack, the top-level structure, section 1's quality goals.

**Watch for:** detail that belongs in sections 5, 8 or 9. Link there.

## 5. Building Block View

**Contains:** the static structure. Level 1: the whole system as a white box,
a diagram of its building blocks and a table giving each one's
responsibility, interface and location. Level 2: the same treatment for the
blocks that are large or important enough to open up.

**Evidence:** directory structure, entry points, what imports what.

**Watch for:** every documented block still exists at the stated path, and
every top-level directory or module is covered by some block. Dependencies
drawn in the diagram match actual imports.

## 6. Runtime View

**Contains:** a few scenarios that show the building blocks working together,
as sequence diagrams: the primary use case, sign-in or another security
relevant flow, an exchange with an external system, and one failure or
fallback path. Three to six scenarios, not every code path.

**Evidence:** trace the real call path from the entry point and name the
actual routes and functions.

**Watch for:** scenarios for features that were removed, steps that no longer
happen, participants named differently from section 5.

## 7. Deployment View

**Contains:** the infrastructure the system runs on, the environments, which
building block runs where, and the configuration each environment needs.

**Evidence:** container and infrastructure files, CI/CD pipelines, hosting
config, database migrations, the example environment file, deployment notes
in the README.

**Watch for:** when the repository holds no deployment configuration,
document what the code requires of a host and raise the actual hosting setup
as an open question. Do not guess a provider.

## 8. Cross-cutting Concepts

**Contains:** approaches that apply across building blocks. Typical topics:
domain model, authentication and authorisation, persistence, state
management, error handling, caching, configuration, security, logging,
internationalisation, testing. For each: how it works here and where to see it.

**Evidence:** shared modules, type definitions, schema and access policies,
middleware, patterns that repeat across files.

**Watch for:** include only the topics this codebase actually has an approach
for. A concept that is absent (no tests, no logging) is a finding for
section 11, not an empty heading here.

## 9. Architecture Decisions

**Contains:** the decisions that are significant, costly to reverse or
surprising, each as a short record: context, decision, consequences, status.

**Evidence:** existing records, git history and commit messages, dependencies
that were added or dropped, README explanations.

**Watch for:** this section is a history. Never delete or reword a past
decision; when the code has moved away from one, set its status to
*superseded* and add the new one. Add decisions the code makes visible that
are not yet recorded. Take the rationale from commit messages or the README
where it is stated, and raise an open question where it is not.

## 10. Quality Requirements

**Contains:** the quality goals from section 1 made concrete, as a quality
tree or a list of scenarios (stimulus, response, measure).

**Evidence:** mostly intent. Mechanisms in the code (caching, access
policies, fallbacks) show which qualities someone cared about.

**Watch for:** scenarios that name a mechanism which has changed. You may
propose scenarios implied by mechanisms in the code; label them *derived from
code* so a person can confirm or drop them.

## 11. Risks and Technical Debt

**Contains:** known risks and debts, ordered by priority, each with its
consequence and, where one is evident, a mitigation.

**Evidence:** TODO and FIXME comments, missing tests or CI, pre-release or
outdated dependencies, single points of failure, reliance on external APIs
and their limits or terms, manual deployment steps, security gaps.

**Watch for:** remove items the code has resolved. Report what the evidence
shows, with its location; do not pad the list with generic risks.

## 12. Glossary

**Contains:** the domain and technical terms a newcomer needs, as an
alphabetical table of term and definition.

**Evidence:** domain types, table and column names, status values, labels in
the user interface, names used in the shared brief.

**Watch for:** terms for things that no longer exist. One term per concept:
when code and interface use different words for the same thing, list the main
one and note the synonym. The other sections are being written at the same
moment, so work from the code; the orchestrator adds terms they send over.
