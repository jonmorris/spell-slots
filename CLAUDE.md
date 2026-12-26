# Spell Slots

A priority tracker that gives each day a finite pool of spell slots. See
`README.md` for the premise, the mechanics, and how to run and deploy it.

## How we work: ideas versus decisions

Follow `docs/agents/how-we-work.md` on every task. In short: everything the owner says is an idea unless they say "decide", "lock in" or "make that the rule", and only the owner promotes an idea to a decision.

## Running records

`docs/DECISION-LOG.md` and `docs/CASE-STUDY.md` are repo-only indexes over the
other docs. They are never built or shipped, and they are kept *as the work
happens* — backfilling them later loses exactly the reasoning that makes them
worth having.

**When a change makes a decision, or is worth telling, update them in the same
commit as the change itself.**

- **A decision** — anything a future reader might otherwise undo by accident —
  gets an entry file in `docs/decision-log/`, named
  `YYYY-MM-DD-short-name.md` and holding exactly one table row.
  **Always a new file, never an edit to the table in `DECISION-LOG.md`.**
  Separate files never conflict between branches; appended rows always do.
  Fold them into the table with `npm run decision-log -- --fold`, on the
  default branch, in a commit of its own.
- **The why** goes in a document, not only in the entry: `README.md` for
  anything a user would want to know, `docs/DECISIONS.md` for trade-offs and
  the deferred list. The log's Ref column points at it. If the why isn't
  written anywhere, write it first.
- **Worth telling** means a module in `docs/CASE-STUDY.md` — add or amend one,
  and add a row to its *Log of additions*. Leave `[[placeholders]]` for
  anything about role, intent, metrics or reflection: those are the owner's to
  fill in and must never be invented.

`npm run decision-log` validates and prints what is pending. `npm test` fails
on a malformed entry, so a bad row cannot reach the table.

Kinds are `Product`, `Design`, `Copy`, `Engineering`, `Process`, `Deferred`,
`Reversed`, defined in `scripts/decision-log/entries.mjs`. A reversed decision
gets a new `Reversed` row; the old row stays.

## Conventions

- Follow `docs/WRITING.md` when writing or changing any text people read.
- Before merging new or reworded text that a player sees or hears, have a fresh subagent
  review it: `docs/agents/copy-review.md`. This is a standing request from the owner, so
  no need to ask first.
- Before merging a change to how a screen looks, have a fresh subagent look at before and
  after pictures: `docs/agents/design-review.md` (proposed, on trial).
- Before merging, go through `docs/CHECKS.md` for accessibility, security and
  privacy, as deeply as the change needs. The simulated people (`npm run verify:flows`)
  run weekly and before a release, not on every change. Never drop or slow down a check
  because it hasn't found anything lately: tell the owner, who decides.
- `src/game/` is pure logic with no React — keep it that way, and test it
  there rather than through the UI.
- `npm test` is the fast loop. `npm run verify` needs `npm run build:preview` first and
  drives the real build in Chromium; run it before anything touching the
  service worker, the manifest, or the day rollover.
- After changing XP, levels, the catalog, books or abilities, run `npm run balance` and
  tell the owner what moved. A new way to earn XP, or a new kind of thing to do, has to
  be added to `src/game/balance/`: see `docs/DECISIONS.md → Checking the balance`.
- Don't hand-edit `public/icons/` — regenerate with `npm run icons`.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout; decisions live in the decision log, not ADRs. See `docs/agents/domain.md`.
