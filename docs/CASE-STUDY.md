# Spell Slots — case study

A running, modular case study of this project, kept in the repo so it is
written while the reasons are still fresh rather than reconstructed from a
diff a year later.

This file is not built or shipped. It is source material for a portfolio
write-up, a conference talk, or an interview answer.

## How this file works

**Modules, not chapters.** Each `##` section stands alone. A write-up can take
modules 1, 2 and 9 and drop the rest without leaving a hole — no module
depends on the one before it, and none says "as we saw above".

**Every module opens with an italic tag line:**

- ***Core*** — the spine. Any version of this story includes it.
- ***Optional [audience]*** — for the long form, or for the named audience.
- ***Evidence:*** what to show beside the text. `[ ]` means not captured yet;
  `[x]` means it exists and where.

**Running.** When a piece of work is worth telling, add or amend a module and
add a row to *Log of additions*. Facts and dates come from
`docs/DECISION-LOG.md`; the reasoning comes from `docs/DECISIONS.md` and the
README. This file is where they stop being a record and become a story.

**Placeholders** in `[[double brackets]]` are for the owner to fill in — role,
tools, metrics, reflections, anything about intent or experience. These are
never invented or guessed; an empty placeholder is better than a plausible
lie.

## Suggested cuts

| Form | Modules |
| --- | --- |
| Short — portfolio tile, ~200 words | 1, 2, 3, 11 |
| Standard — case study page | 1, 2, 3, 4, 5, 8, 10, 11 |
| Long — talk, deep-dive, or interview | All |

---

## 1. Overview

*Core. **Evidence:** `[ ]` hero shot of the Today view at a high level, all four tiers in play; `[ ]` the three-orb app icon.*

Spell Slots is a habit and priority tracker built on a hard limit. A day grants
a finite number of "spell slots", borrowed from tabletop RPGs; big commitments
consume one, small things are free "cantrips", and the slots refill overnight.
Finishing every slot completes the day and earns experience; experience earns
levels; a level grants exactly one more slot. Capacity is something you grow
into by finishing the days you already have.

It is an offline-first installable web app with no account and no server.
Everything lives on the device.

- **Role:** [[your role — e.g. sole designer and engineer / direction and review]]
- **Timeline:** first working version built 2026-09-15; [[ongoing? how long since?]]
- **Tools:** React, TypeScript, Vite, vite-plugin-pwa, Vitest, Playwright, GitHub Pages
- **Team:** [[who else, if anyone]]
- **Status:** [[live and in daily use? / prototype? / parked?]]

## 2. The problem

*Core. **Evidence:** `[ ]` a screenshot of a typical overloaded to-do list for contrast.*

Conventional to-do apps are unbounded by design. They let you write down twenty
things for a Tuesday, and the interface treats all twenty as equally plausible.
The result is predictable: you finish four, carry sixteen, and end the day
having worked hard and still feeling behind. The app's only feedback is a
growing list of things you didn't do.

The failure isn't willpower, it's the data model. An unbounded list cannot tell
you that you have over-committed, because it has no concept of capacity. Every
to-do app is implicitly claiming your day is infinite.

## 3. Reframing the brief

*Core. **Evidence:** `[ ]` the level-1 Today view — two slots, nothing else, which is the whole argument in one screen.*

The reframe was to make the limit the product rather than a warning.

At level 1 you get **two slots**. Not a suggestion, not a soft target — the
interface will not let you prepare a third. The interesting question stops
being *what could I do today* and becomes *what deserves one of my two slots*.

That inversion drove everything downstream. If the cap is real, it has to be
enforced in the data model, visible in the layout, and impossible to argue
with. And if the cap is real, the app owes the user an escape valve for the
genuinely trivial — hence cantrips, which are free, unlimited, and deliberately
excluded from whether a day counts as complete. The cap only works if it is
never the thing stopping you from watering a plant.

[[What prompted this project in the first place — a personal frustration, a
specific bad week, something you read?]]

## 4. Designing the economy

*Optional [design, product]. **Evidence:** `[ ]` the slot table from the README; `[ ]` the Character sheet showing earned slots as filled pips and next-level slots as hollow ones.*

The mechanics needed to reward the right behaviour, which meant being careful
about what earns points.

**Tiers measure effort, not importance.** A 1st-tier slot is a focused twenty
minutes; a 4th-tier slot is the thing that would make the day matter. Sorting
by importance would have recreated the priority-flag problem where everything
drifts to "high". Sorting by cost is a question people can actually answer.

**Levels grant one slot at a time, slowly.** The XP curve is superlinear, so
early levels land in a couple of days and later ones take weeks. Growing
capacity fast would rebuild the overloaded list the app exists to prevent. A
level-up should pose a single question — what else can I genuinely hold?

**Upcasting** lets a small task be cast from a bigger slot when that's what's
left, earning the bigger slot's XP, because the energy was spent either way.

**An unfinished day carries no penalty** beyond losing the bonus and the
streak. No red badges, no "you missed 3 days". The premise depends on people
still being here in month two.

## 5. Making the limit visible

*Optional [design]. **Evidence:** `[ ]` the three orb states side by side; `[ ]` a full multi-tier day showing the colour escalation from sky to amber.*

A cap you have to read is not a cap. The day is drawn as a column of orbs —
hollow for an empty slot, charged once something is prepared in it, blazing
once it is cast. Tiers are colour-coded in escalating warmth so the shape and
weight of a day is legible before a single word is read.

The empty orb does real work: it is a visible, finite space, so an unfilled
slot reads as *available capacity* rather than as another unfinished task.
This is the one place where a to-do app's usual red-dot grammar is exactly
inverted.

[[Was there a version that didn't work? Anything you tried and threw away?]]

## 6. Two engineering decisions that paid for themselves

*Optional [engineering]. **Evidence:** `[x]` `README.md → How it's built`; `[ ]` the undo case on video — check the last spell, watch the bonus land, uncheck it, watch it leave cleanly.*

**Today's XP is derived, not accumulated.** Experience from finished days is
banked; today's is recomputed from today's state after every change. The
alternative — incrementing a counter on each completion — would have needed a
matching decrement on undo, and every such pair is a drift bug waiting to
happen. Deriving it means unchecking the last spell of the day takes back the
rest bonus exactly as cleanly as checking it granted it, with no reconciliation
logic at all.

**A day is a date key, not a timestamp.** The day boundary is configurable and
defaults to 4am, so finishing something at 1am still spends the previous day's
slot. This matches how people actually experience a late night, and it turns a
whole category of timezone and midnight-rollover bugs into string comparison.

## 7. Saying no on the record

*Optional [product, process]. **Evidence:** `[x]` `docs/DECISIONS.md → Not doing (yet)`; `[ ]` the Deferred rows in the decision log.*

The deferred list is kept in the repo with reasons, not as a backlog anybody
promised to deliver.

- **No accounts, sync, or backend.** It would be more convenient, and it would
  need a server, a privacy policy, and somebody's uptime. For a habit tracker,
  local-only is a feature: nothing to sign up for, nothing to leak.
- **No reminders, until people could set their own.** A notification is an
  interruption claiming to be a priority, so the app sent none. That changed on
  2026-12-30: reminders are off until someone sets one, at times they pick, and
  never mention what was missed. See `docs/DECISIONS.md → Reminders`.
- **Rituals repeat daily or not at all.** Recurrence rules are a complexity
  sink, and a habit you only do on Tuesdays is one you're still negotiating.
- **Levels stop at 20.** Past 9/6/4/3 the honest answer is that the app has
  nothing left to give, and inventing prestige tiers rewards the wrong thing.
- **Dark theme only.** The orbs read as *light* because they sit on near-black;
  a light theme isn't a token swap, it's a redesign of the core metaphor.

Writing the reason next to each one is what makes the list useful: it converts
"we never got to it" into a decision that can be revisited on purpose.

Deferred is not forever. On 2026-12-24 the first of these was reversed: the
project is becoming a freemium product, which needs accounts and a backend.
The written reason made it clear what was being traded away.

Four days later the plan changed again. The subscription went, and accounts moved behind
the app stores: test with friends, wrap the web app for phones, launch, and rebuild natively
only if the wrapper turns out to be the problem. Each step has a condition for moving on, so
"is it time yet?" has an answer agreed before anyone is tempted by the next thing.

[[Owner: what made you drop the subscription?]]

[[Why go commercial, and why now?]]

## 12. Character creation as onboarding

*Optional [design, product]. **Evidence:** `[ ]` the class picker; `[ ]` the finished character sheet.*

Onboarding borrows the best part of a tabletop game: making the character. The
player names them, picks a class such as Houseplant Witch, and chooses habits as
spells. Along the way they meet the two-slot limit by hitting it, not by reading
about it.

The class also colours the whole app, which gives the paid tier something to
sell that isn't capacity: Wizard, Cleric and Druid are free, the rest are not.

For people who don't know where to start, ready-made tomes cover common
goals. They fill the spellbook, never the day.

[[Where did the idea come from? How did real people react?]]

## 8. Quality, and what it caught

*Optional [engineering, process]. **Evidence:** `[x]` 62 passing tests, 15 browser checks; `[ ]` terminal capture of `npm test` and `npm run verify` green.*

Correctness is checked at two levels, because the risky parts live in different
places.

The rules engine is pure functions, so unit tests cover it cheaply and
completely — the slot table never shrinking as levels rise, streaks surviving
skipped days, upcasting, save repair. But the three things most likely to break
a PWA are invisible to unit tests: whether the service worker takes control,
whether the app renders with the network off, and whether leaving it overnight
rolls the day over correctly. Those are properties of the built artefact in a
real browser, so `scripts/verify-pwa.mjs` drives the real build in Chromium and
checks all three.

Two things this actually caught:

- **A silent data-loss bug.** The save loader was deliberately forgiving so a
  partial save would still open — which meant importing any valid JSON handed
  back a *fresh game*, erasing the player's history with no warning. Since the
  export is the only backup that exists, that was unrecoverable. Found by
  re-reading the diff adversarially, not by a test.
- **A deploy that could never run.** The Pages workflow triggered on `main`,
  but the repository's first push had created a differently-named default
  branch, so no `main` existed and zero workflow runs ever fired. Pages was
  correctly configured and the site was simply never built.

[[Anything that got through and bit you later?]]

## 9. Shipping it

*Optional [engineering]. **Evidence:** `[ ]` the live site on a phone home screen, installed, showing the generated icon; `[ ]` a green Actions run.*

The app deploys to GitHub Pages from a workflow on push. Two details that
mattered more than expected:

A project Pages site is served from a subdirectory, not the root, so the base
path, the manifest `scope` and `start_url`, and the service worker's scope all
have to agree — if they don't, the app loads but silently refuses to install.
The verification script was made base-aware so the subpath build is checked
exactly as it will be served.

The workflow now triggers on whichever branch the repository reports as its
*default*, rather than a hard-coded name, so it deploys regardless of what that
branch is called and survives a later rename.

The icons are drawn procedurally by a script that encodes the PNGs itself, so
the repo carries no binary source art and no build-time image dependency.
Changing the icon is an edit to a number, not a round trip through a design
tool.

When the app got its own address, the preview stayed. Merging still updates the
preview, and the real site moves only when someone presses release. Saves belong to
one web address, which shaped the rest: every other address redirects, and the old one
was left alone until characters could be carried over with a backup.

Then the front page became a website and the app moved behind it. A subdomain was the obvious
place, but it would have stranded every save, so the app went to a path on the same address. The
first try had a mistake no unit test could see: anyone who already had the app would have
stayed on the old version for good. Opening the live version and then swapping in the new one
showed it.

The first demo gave visitors 3 tasks and asked them to finish all 3. That taught
them the gesture, but left out the choice. The rewrite gave them 1 slot and asked
whether to spend it on dinner, laundry or a book. Doing the one thing they chose
finishes the day, just as it would in the app.

## 10. Working with an AI collaborator

*Optional [process, AI-curious audiences]. **Evidence:** `[ ]` a representative commit message; `[ ]` this file and the decision log as artefacts of the practice.*

The project was built in collaboration with an AI coding agent, which shaped
the process in ways worth naming.

Commit messages were written to carry the *why*, not the *what* — which is why
this case study and the decision log could be backfilled from history at all.
Verification was weighted heavily toward things a model cannot confirm by
reading its own output: a real browser, a real build, a real day rollover.
Several of the most valuable catches came from adversarially re-reading a diff
that already passed its tests.

[[Your own view: what did the collaboration do well, where did you have to
push back, and what would you do differently? This module is worthless without
a first-person opinion — leave it out of a write-up rather than fill it with
generalities.]]

## 11. Outcome and reflection

*Core. **Evidence:** `[ ]` usage over time, if you have it; `[ ]` a screenshot of a real streak rather than a seeded one.*

[[Did it actually change your behaviour? Be concrete — what did you do
differently, and for how long?]]

[[Usage: how many days adventured, what level did you reach, longest streak?
These come straight off the Character sheet.]]

[[Did anyone else use it? What did they say?]]

[[What would you change about the premise now, having lived with it? The most
interesting version of this answer names something the design got wrong.]]

What the project argues, and what I'd defend: **an app that lets you plan an
impossible day is not neutral — it is actively participating in the problem.**
Capacity should be a number the tool knows, enforces, and grows with you.

---

## 13. A written specification as the reset

After several rounds of changes drifted from what the owner wanted, the owner
wrote the product and progression down and set that document as the direction.
The build replaced tiered slots with one cost per task, separated routines from
priorities, and made XP depend only on following through once a day.

The specification's next abilities followed as tickets with testable criteria.
Records, practice points and mastery are all worked out from the day history
rather than stored, so undoing a cast undoes everything that followed from it.

With the features in, a review of the look found purple gradients and glow on
every screen competing with the slots. The chrome went neutral grey, which was
clearer but lost character, so the purple came back as flat colour and only the
cast orbs glow. Gold later took on a meaning of its own: where you are, and what
you've done, so a spell turns from purple to gold as it is cast.

The once-a-day XP rule did not survive its first day of use. One cast reached
level 2 and every later one gave nothing, so the owner replaced it: everything
completed gives XP, and undoing takes it back. The specification had marked its
XP model as proposed for testing.

Some of that lost character then came back where it could mean something. The
frame around the level grows more ornate at every one of the 20 levels. Three
designs were drawn as pictures first so the owner could pick one, and the owner
chose to keep all three.

Repeat schedules went the same day. The specification had daily, weekly, monthly
and yearly repeats, and missed ones stayed on record. The owner found them work
to set up and discouraging to miss, so now nothing repeats and only what was done
is shown. The nine built-in targets for walking and reading went too: the amount
is simply part of the name, "Walk 10 minutes".

The "Also done" field followed. It let you log anything after the fact, which made
preparing optional, and the owner saw that as a pitfall. Something unplanned is now
prepared and cast like any other spell.

Harder versions then came back in another shape. Instead of an amount to pick, the
next step is a new spell you earn by doing the one before it: five days of "Walk 10
minutes" earns "Walk 20 minutes". You keep both, and neither is worth more.

The Library then became a small market. Casting any spell gives a gold piece, and
gold buys books of spells that start harder. Tiers stayed free, because paying to
walk further after earning it would charge people for doing well.

That left four systems and no picture of them. A skill tree took the Library's place:
one branch for each starter book, each spell growing sideways into its harder tiers,
and the books for sale as forks. It was drawn and approved before any of it was built.

Gold lasted a few hours. With a tree on screen, a point for each level was the plainer
way to pay for a book, and it gave levelling up something to choose.

Levelling up used to open a pop-up over whatever was being ticked off. The owner asked
for more fanfare and, at the same time, for less interruption. Both came from one change:
a level now waits quietly beside the XP bar, and the celebration starts when the player
presses **Level up**. The button first sat beside the bar, which shrank the bar at the moment
it filled, so it moved behind it, and then behind the crest too.

Weight lifting became the fifth branch. It suits a tree well: a push-up against a wall
leads to one on a bench, then one on the floor.

Then the tree was filled in. It went from 68 spells to 187, with new branches for calm,
making things and money, and enough books for the points to last nearly to the top level.
Running starts with one minute at a time. Someone who already runs can say so and skip
ahead, at the XP that climbing there would have given.

With the main screens in place, they were checked against WCAG and Apple's and Google's
guidance. The text contrast had held up, but the pop-ups hadn't: Android's Back left the
app instead of closing them. Moving them to the browser's own dialog fixed that, along
with the keyboard and screen reader problems.

Progress had ended up in two places: records and mastery in the Spellbook, history and
accomplishments on Character. The owner noticed while using it. Putting them on one page
showed how much was said twice, and the duplicates went.

The next question was how to show consistency without showing failure. The answer on trial
is a grid with a colored square for each day something was done, where an empty day is
only background. An XP log came with it, so a level can be traced to what earned it.

Simulated users then went through the app on a phone-size screen: someone new, someone in
a hurry, someone back after a week. The one in a hurry found the worst problem, a typed
spell that vanished on Done. The runs became a script, so later changes get the same check.
They stand in for clumsy fingers, not for real people's opinions.

At level 10 the owner found the climb slow. The numbers agreed: a level there took about four weeks. The totals came
down to reach level 20 in about six months, and nobody lost a level. Cantrips such as a
glass of water became repeatable at the same time, with a count but no target. Soon after,
cantrips left the skill tree they never appeared on: now 20 in five simple categories, plus your own.
Then six of them shrank, because doing the dishes is a real task and washing one dish isn't.

The owner then asked for a reward for finishing everything prepared, so that a busy day is
planned small. A streak was the obvious form, and the wrong one, because one bad day would
cost the most. The bonus is a flat amount, however much was planned, and the larger one
comes every third finished day, in a row or not.

Things to avoid didn't fit "cast a spell when you've done it", because "No alcohol" isn't
finished until the day is. The first idea kept them outside the slots, as costing no time.
The owner's answer, that time isn't really what a slot stands for, made them wards:
spells that use a slot and are held instead of cast, and can be marked the next morning.
They were all hand-written at first. The owner pointed out that spells have a tree to grow
on, so wards got a branch with the same rules.

Projects had no place yet, such as buying gifts for the whole family. The first drawing was
a dungeon, with a room for each person. The owner turned it down: nobody's gift should be
locked behind someone else's, and a project isn't something you repeat. It became a quest, a
list in groups with nothing locked. A few questions fill it in, and only its next task shows
beside the day's spells.

People also follow plans made by someone else, such as a month without alcohol or a cleaning
routine. Many of those start over after one bad day. Here a plan waits on the day it reached,
and a month only counts the days that were held.

A bonus for finishing a day only helps if small days feel allowed. So a day with one spell
no longer shows its empty slots, and a whole day can be set aside for rest, marked on the
Progress grid like anything else done.

The owner asked for streaks people could share. The app had dropped streaks on purpose, so
the picture counts days instead: a star for each one, evenly spaced, with no way to show a
gap. It is drawn on the phone, and the name can be taken off before it goes anywhere.

The owner also wanted a cast to sometimes say "good job", or that you're being consistent.
On trial, about one cast in five leaves two or three words on its card. The lines that count
days only count what was done, and wards never get a count.

Planning how projects might work raised the question of where their tasks get ticked off.
The owner answered it for the whole app: things are completed only on the first tab, Focus,
the Spellbook is for managing, and Character is for meta and settings. Checking the app
against that found two buttons in the Spellbook that could finish something, and both went.

Quests brought up the Spellbook itself. Each new kind of thing had gone under the last, and by
level 20 the first page was more than three screens long. Three layouts were drawn on day one
and at level 20, since a layout that suits one can fail the other. The owner picked the one
that sorts by a single question: does it fit in a day, or take longer?

Teaching all of this without nagging took a limit first. The first day showed two quests before
saying what a quest was, and the owner wanted that fixed without a forced tutorial or constant
pings. On trial, the first quest is an offer that explains itself and can be turned down. A tip
comes up once, where it's useful, and only for something not used yet. Whatever gets closed is
kept on a Messages page, so closing something is never a mistake.

Then, with friends about to try it, the owner took quests and campaigns out again. They were
extra tasks in a nicer package, and what needed testing was the core: a few spells a day, and
whether people come back to it. Almost a quarter of the code went in one change. Nobody's
history went with it: an old save opens with its XP and its past in place, and keeps its
quests in case they return.

[[Owner: what prompted writing it down, and what you expect it to change.]]

---

## Log of additions

| Date | Module | Change |
| --- | --- | --- |
| 2026-11-19 | All | Initial draft, backfilled from git history, the README, and the decision log |
| 2026-12-24 | 7 | The no-accounts decision is reversed for a commercial direction |
| 2026-12-24 | 12 | Added character creation |
| 2026-12-24 | 12 | Classes get colour schemes and a free/premium split |
| 2026-12-24 | 12 | Added ready-made spell books |
| 2026-12-24 | 12 | Every class became a spellcaster, and spell books became tomes |
| 2026-12-25 | 13 | Added the progression specification and rebuild |
| 2026-12-25 | 13 | Added the abilities built from the specification's tickets |
| 2026-12-25 | 13 | Added the abilities for levels 11 to 20 |
| 2026-12-25 | 13 | Restyled the app so only the slot orbs carry colour |
| 2026-12-25 | 13 | Brought the purple back as flat colour |
| 2026-12-25 | 13 | Replaced once-a-day XP with XP for everything completed |
| 2026-12-25 | 13 | Repeat schedules and missed days removed |
| 2026-12-25 | 13 | Walking and reading lost their built-in difficulty targets |
| 2026-12-25 | 13 | Weekly planning removed |
| 2026-12-25 | 13 | Removed "Also done", so everything done is a prepared spell |
| 2026-12-25 | 13 | Added tiers of the starter spells, earned by practice |
| 2026-12-25 | 13 | Added gold and books to buy |
| 2026-12-25 | 13 | Added the skill tree in place of the Library |
| 2026-12-25 | 13 | Skill points replaced gold |
| 2026-12-25 | 13 | Added a Strength branch to the skill tree |
| 2026-12-25 | 13 | Added the accessibility and mobile rounds |
| 2026-12-25 | 13 | Moved all progress to Character |
| 2026-12-25 | 13 | Added a level frame that grows more ornate |
| 2026-12-26 | 13 | Added the Progress grid and the XP log |
| 2026-12-26 | 13 | Added simulated user runs |
| 2026-12-26 | 13 | Made the level frames thinner and quieter |
| 2026-12-26 | 13 | Added wards, for things to hold off from |
| 2026-12-26 | 13 | Gave every section the same sub-tabs |
| 2026-12-26 | 13 | Showed XP as it is earned, and what gives it |
| 2026-12-26 | 13 | Gave wards their own branch on the skill tree |
| 2026-12-26 | 13 | Redrew the crest as a star that gains points at each rank |
| 2026-12-26 | 13 | Made a refresh keep your place and load the newest version |
| 2026-12-26 | 13 | Shortened the levels and let cantrips repeat |
| 2026-12-26 | 13 | Made levels wait for a button, with a small celebration |
| 2026-12-26 | 13 | Checked accessibility, security and privacy on every change |
| 2026-12-26 | 13 | Gave higher tiers more XP |
| 2026-12-26 | 13 | Added pictures of a win to share |
| 2026-12-26 | 13 | Added a balance check that plays the game as six kinds of player |
| 2026-12-26 | 13 | Added a small buzz for casting, finishing the day and leveling up |
| 2026-12-26 | 13 | Took cantrips out of the skill tree and let players write their own |
| 2026-12-26 | 13 | Added rest days, and stopped showing empty slots once a day has a spell |
| 2026-12-26 | 13 | Tried holding a spell to cast it, with a tap as a setting |
| 2026-12-26 | 13 | Added optional sounds, off to start, on the same moments as the buzz |
| 2026-12-26 | 13 | Added a bonus for finishing what you prepared, that a missed day can't break |
| 2026-12-26 | 13 | Tried a small option to repeat a spell, inside its menu |
| 2026-12-26 | 13 | Gave each cantrip a small picture that arrives on a tap and stays as the count |
| 2026-12-26 | 13 | Closed three ways to farm XP and rearranged what levels give |
| 2026-12-26 | 13 | Tried an occasional kind word on a spell once it's cast |
| 2026-12-26 | 13 | Replaced the first sounds with one the owner picked for each moment |
| 2026-12-26 | 13 | Gave each section one job, with everything completed on Focus |
| 2026-12-26 | 13 | Hid the cantrip pictures the same day, because they were close but not right |
| 2026-12-26 | 13 | Tried quests, for projects with several tasks, after turning down a dungeon with locked rooms |
| 2026-12-26 | 13 | Filled in the skill tree, and let people skip steps they can already do |
| 2026-12-26 | 13 | Tried ready-made campaigns that wait instead of starting over |
| 2026-12-26 | 13 | Sorted the Spellbook into three pages by how long things take |
| 2026-12-26 | 9 | Got the app ready for its own address, with releases kept apart from the preview |
| 2026-12-26 | 13 | Tried small announcements for round numbers of spells and days, counted in total and never in a row |
| 2026-12-26 | 13 | Tried an intro quest that goes on teaching after setup, with steps that complete when you do them |
| 2026-12-26 | 13 | Gave gold a meaning: where you are and what you've done |
| 2026-12-26 | 13 | Shrank the cantrips that were really spells |
| 2026-12-26 | 13 | Stopped text that comes and goes from moving the page, with a check that measures it |
| 2026-12-26 | 13 | Gave the full XP bar a small moment, and turned it into the Level up button |
| 2026-12-26 | 13 | Had a fresh reader check the app's wording, after a stiff line got past the writing guide |
| 2026-12-26 | 13 | Made the whole level bar the Level up button |
| 2026-12-26 | 13 | Moved the simulated people to a weekly run, and kept every other check on every change |
| 2026-12-26 | 9 | Got the live site ready to share: a privacy page, a link picture, and debug buttons only on the preview |
| 2026-12-26 | 9 | Gave crashes a calm screen that keeps the save, and people a way to report a problem that shows everything it includes |
| 2026-12-26 | 9 | Gave the app a website, and moved the app behind it without moving anyone's save |
| 2026-12-26 | 9 | Rewrote the website after the owner called a heading "ai slop": the review only took bad lines out, so writers now draft several options first |
| 2026-12-27 | 13 | Tried introducing quests with an offer instead of starting one, and a page that keeps what people close, with a limit on how often the app speaks up |
| 2026-12-28 | 13 | Took quests and campaigns out before the friends test, so it tests the core |
| 2026-12-28 | 7 | The subscription is dropped for a step-by-step path to the app stores |
| 2026-12-28 | 9 | Changed the website demo so choosing 1 task and finishing it completes the day |
| 2026-12-30 | 9 | Added reminders whose server knows when to send but never what they say |
