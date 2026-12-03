---
name: update-arc42
description: Update the arc42 architecture documentation in docs/architecture/ so it matches the current state of the codebase, using one parallel subagent per arc42 section. Use this whenever the user asks to update, refresh, sync, regenerate or create the architecture documentation or arc42 docs, asks whether the architecture docs are still accurate, or has just finished a change that alters structure, dependencies, the data model, deployment or external integrations and wants the docs brought in line.
argument-hint: "[sections to update, e.g. 5 7 glossary - omit for all twelve]"
---

# Update the arc42 architecture documentation

Bring `docs/architecture/` in line with the code as it is now. The code is the
source of truth for facts (what exists, how it connects, where it runs). People
are the source of truth for intent (goals, stakeholders, why a decision was
made). The job is to fix the first without inventing the second.

You are the orchestrator: survey once, hand each section to its own subagent,
then make the twelve results read as one document.

## Layout

One file per arc42 section, plus an index. One file per section is what makes
parallel updates safe: every subagent owns exactly one file.

| # | File | Section |
| --- | --- | --- |
| 1 | `01-introduction-and-goals.md` | Introduction and Goals |
| 2 | `02-architecture-constraints.md` | Architecture Constraints |
| 3 | `03-context-and-scope.md` | Context and Scope |
| 4 | `04-solution-strategy.md` | Solution Strategy |
| 5 | `05-building-block-view.md` | Building Block View |
| 6 | `06-runtime-view.md` | Runtime View |
| 7 | `07-deployment-view.md` | Deployment View |
| 8 | `08-crosscutting-concepts.md` | Cross-cutting Concepts |
| 9 | `09-architecture-decisions.md` | Architecture Decisions |
| 10 | `10-quality-requirements.md` | Quality Requirements |
| 11 | `11-risks-and-technical-debt.md` | Risks and Technical Debt |
| 12 | `12-glossary.md` | Glossary |
| | `README.md` | Index: links, one-line summaries, last-updated commit |

If the directory already exists with different file names, keep those names and
map the sections onto them, because other documents may link to them. If the
documentation is a single file, parallel writers would overwrite each other:
have each subagent return its section as text instead of editing, and write
the file yourself.

A missing file or a missing directory is not an error. Create it; the first run
of this skill is how the documentation comes into being.

## Workflow

### 1. Decide the scope

Requested sections: `$ARGUMENTS`

Empty means all twelve. Otherwise accept numbers (`5 7`) or names
(`glossary`, `deployment`) and update only those. When the user describes a
change instead ("we swapped the auth provider"), pick the sections it touches
and say which ones you chose.

### 2. Survey once

Spend a few commands, not a deep read. The subagents do the deep reading.

- The file tree, the dependency manifest, config and schema locations.
- What is already in `docs/architecture/`.
- What changed since the docs were last touched:

```bash
git log -1 --format='%H %cs' -- docs/architecture
```

```bash
git diff --stat <that-commit>..HEAD -- . ':!docs/architecture'
```

Then write a **shared brief** of roughly 20 to 40 lines:

- what the system is, in two sentences
- the stack, with versions from the manifest
- the top-level building blocks, each with the **name to use for it** and its path
- external systems and services
- where the schema, configuration and deployment setup live
- what changed since the last documentation update (or "first run")

The brief exists for consistency. Twelve agents working alone will each give
the same component a different name, and a shared vocabulary is most of what
makes separate sections read as one document. It is a hint about where to look,
not a substitute for looking: say so in the brief when you are unsure.

### 3. Fan out, one subagent per section

Launch every in-scope section **in a single message** with the Agent tool
(`general-purpose`), so they run concurrently. Do not do the section work
yourself and do not launch them one after another.

Subagents start with no context. They see only the prompt, so give each one
this, filled in:

```
You are updating one section of this repository's arc42 architecture
documentation so that it matches the current codebase.

Section: <number> <title>
Your file: docs/architecture/<file>   (<exists | does not exist yet - create it>)

First read <absolute path to this skill>/references/sections.md: the
"Writing rules" at the top and the part for your section. Follow them.

Shared brief (use these names for the building blocks; verify before relying
on anything else in it):
<shared brief>

Then:
1. Read your file if it exists.
2. Investigate the codebase as far as your section needs.
3. Edit your file so every statement in it is true of the code as it is now.
   Edit only your file. Other sections are being updated by other agents at
   the same moment.
4. Reply with the report described under "Report" in sections.md.
```

Use the absolute path of this skill's directory, which you were given when the
skill loaded.

### 4. Integrate

When all subagents have reported:

1. **Cross-section notes.** Each report can carry notes for other sections
   (a term for the glossary, a risk, an undocumented decision). Apply them to
   the right file yourself. Skip notes for sections outside this run's scope
   and mention them in your summary instead.
2. **Contradictions.** Where two sections disagree about a fact, check the code
   and correct the wrong one.
3. **Index.** Write or update `docs/architecture/README.md`: a link and a
   one-line summary per section, and the commit and date the documentation now
   reflects (`git rev-parse --short HEAD`).
4. **Check.** Read the diff of `docs/architecture/`. Confirm relative links
   point at files that exist, Mermaid blocks are well-formed, and no section
   was rewritten wholesale when only a detail changed.

### 5. Report to the user

Per section: updated, created or unchanged, with one line on what changed.
Then the **open questions** the subagents collected, grouped by section. These
are the things only a person can answer, and they are the most useful part of
the summary. Do not commit unless the user asked for it.
