# Decisions

The reasoning behind choices that aren't explained anywhere else.

Most of this project's "why" already lives somewhere readable: the premise in
`README.md`, the progression in `README.md → Leveling`, the two
load-bearing engineering choices in `README.md → How it's built`, and a lot of
detail in the commit messages. This file is for the rest — the trade-offs that
were made deliberately but had nowhere to be written down, and the things
deliberately *not* built.

`docs/DECISION-LOG.md` indexes these. It is the table of contents; this is one
of the places the reasoning lives.

## Not doing (yet)

These were considered and set aside on purpose. They are not a backlog
anybody has committed to.

**No accounts, sync, or backend.** The app would be more convenient with your
history on every device. It would also need a server, a privacy policy, and
somebody's uptime. For a habit tracker whose whole value is opening it every
morning, local-only is a feature: nothing to sign up for, nothing to leak,
works on a plane. Export/import covers moving devices. Revisit only if people
actually ask to use it on two devices. *Reversed 2026-12-24: see Going commercial.*

**No reminders or notifications.** *Changed 2026-12-26: see Reminders come before accounts.* A notification is an interruption that
claims to be a priority, which is exactly the thing this app exists to push
back on. If it is ever added, it should be one gentle nudge at a time the
person chose, not a streak-protection alarm.

**Rituals repeat daily only.** *Out of date: see Nothing repeats.* No weekday scheduling, no "every other day",
no cron. See *Rituals are a flag, not a scheduler* below.

**Levels stop at 20.** *The table is smaller now, six slots at most: see
`src/game/config.ts`.* The slot table tops out at 9/6/4/3, which is already
more than anyone should attempt in a day. Past that the honest answer is that
the app has nothing left to give you, and inventing prestige tiers would be
rewarding the wrong thing.

**Dark theme only.** See *Dark only* below.

**No reordering or drag-and-drop.** A slot is a slot; which order you cast in
is yours to decide, not the app's to model.

## The shape of the level curve

*Out of date: see Everything gives XP. The totals are in `src/game/config.ts`.*

The thresholds are `75n² + 75n` (n = level − 1), which is superlinear on
purpose. Early levels land every two or three days, so a new user feels the
first slot arrive while they still remember installing the thing. Later levels
take weeks, because by then each new slot is a real daily commitment and
handing them out quickly would recreate the overloaded to-do list the app is
supposed to prevent. Reaching 20 is meant to take months of consistent use.

The slot table grows by **one slot per level**, never two. A level up should
be a single question — "what else can I genuinely hold?" — not a shopping trip.

## Rituals are a flag, not a scheduler

*Out of date: see Nothing repeats. A ritual is now a spell with a checklist.*

A ritual is a boolean on a spell meaning "prepare this every morning". The
obvious richer design is a recurrence rule: weekdays, every third day, twice a
week. That was rejected. Recurrence rules are a notorious source of complexity
(timezones, skipped days, catch-up semantics), and the failure mode is worse
than the gap: a habit you only do on Tuesdays is a habit you are still
negotiating with. Daily or not at all is the opinionated answer, and it keeps
the long rest trivial to reason about.

## Dark only

The palette is a single dark theme with no light variant and no toggle. The
orbs carry the core metaphor — hollow, charged, blazing — and they read as
*light* because they sit on near-black. On a white background a glowing orb is
just a coloured circle, and the whole visual language goes flat. A light theme
is not a CSS variable swap here; it would be a redesign of the one thing that
makes the app feel like what it is.

## Flat purple, and only the orbs give off light (2026-12-25)

The first look had purple gradients, glows and washes on every screen, so the
slots had to compete with the buttons around them. A review took all of it out
and left neutral grey, with colour only on the orbs. That was clearer, but it
lost character.

So the purple came back as flat colour: dark violet surfaces, violet main
buttons, and a deep purple character card, level badge and cast spells. There are
no gradients or washes behind content, and a cast orb is the only thing that glows.
Gold was for progress and switches, and for the level's frame (below). It has since
grown: see "Gold for what you've done".

Spacing sits on a 4px grid, text comes in a short set of sizes with two weights,
and labels are in sentence case. Text keeps at least 4.5 to 1 contrast.

The review used [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky
(CC BY 4.0).

## Gold for what you've done (2026-12-26)

The owner wanted more gold: "Purple and gold is a solid combo". Three amounts were
drawn on the real screens, each adding to the one before: gold for where you are,
gold for what you've done, and gold for buttons. The owner picked the second.

- **Where you are is gold:** the open tab and sub-tab, the chosen skill tree branch,
  section headings and your rank.
- **What you've done is gold:** cast spells, held wards, the squares on Progress, days
  done in a campaign, and practice and added spells on the skill tree. A spell turns
  from purple to gold as it is cast, so gold is something you did.
- **What you can still do is purple:** main buttons, prepared spells, and spells you
  could add. Gold buttons were turned down, which also keeps the frame's rule below.
- **Cantrips keep their own color,** so they still look different from spells.
- **An interest or signature spell keeps its color as a tint** on the row once it is
  cast, but its orb and edge turn gold like the rest. An interest still colors
  everything waiting to be done.

## The level's frame grows with you (2026-12-25)

The character card has a frame that gets more ornate at every level, with the
biggest change at a new rank. The owner wanted it to advance the way frames do
in games such as World of Warcraft. The designs are our own.

Everyone has the metal frame. There were three to pick from under the card on
Character, and on 2026-12-27 the owner chose one style for now. The other two, a
tooled book cover and an astrolabe, stay in `src/components/frames/`, and `OFFERED`
in `LevelFrame.tsx` turns them back on. Someone who had picked one sees metal, and
their save keeps the choice in case it returns. Selling styles is only an idea.

- **It is decoration.** The card still says the level and rank in words, and
  screen readers skip the frame.
- **It stays flat.** Lit and shaded sides are two flat colours, so there are no
  gradients and nothing glows.
- **It stays behind the number.** The first frames were thick, bright and outlined
  in black, and the owner found them a little too prominent. Now the lines are
  thin, the gold on the card is duller than the gold in the text, and the parts lie
  close to the edge. The step from one rank to the next is still a new metal or a
  new shape.
- **The metal frame is lit from one side.** Every piece is bevelled, and its faces
  take their shade from a light at the top left. Pieces are turned over by moving
  their points, because a mirrored drawing would mirror its light too.
- **It adds gold and metals.** Those colours belong to the frame and mean the
  level, so they are not used for buttons.
- **The crest is a star that gains points at each rank.** It starts as one square
  on its point, and each rank lays another square over it. The owner picked this
  over an XP ring and rank stripes. Earlier crests were a different object for each
  rank, such as a shield or an open book. They looked like separate pictures instead
  of one thing growing, and their wings and rays crowded the XP bar.
- **Each style draws the same star its own way.** Metal is bevelled bars, the book
  cover is fine gold lines, and the astrolabe is solid points around a ring.
- **The crest stays the same between ranks.** At that size, small changes only make
  it busy. The frame on the level card shows every level.
- **It never moves the card.** Every frame takes the same space at every level, so
  switching or levelling up shifts nothing below it.
- **It is drawn in code, not images,** so it fits any width and text size.

## History is kept in full

It was first capped at 400 day records, because every change rewrites the whole
save. The rebuild on 2026-12-25 dropped the cap, and it can't simply come back:
practice days, mastery, personal records, the Progress grid and the XP log are all
worked out from the history now, so trimming it would take progress away. If saves
ever get too big, sum up old days before dropping them.

## A save is never written over blindly

Starting fresh is the only thing the app can do with a save it can't read, and the
first change would then replace it. So the unreadable one is copied to
`spell-slots/unreadable` first, where it can be rescued by hand. The first copy is
kept, because later ones may already be the fresh game.

The app can also be open twice, such as in a browser tab and from the home screen.
Each copy holds the whole game in memory, so an old one would write over what was
done in the other. A copy takes in the newer save when the other one writes it, and
checks again when it comes back into view.

## Why a browser check as well as unit tests

The rules engine is pure functions, so unit tests cover it completely and
cheaply. But three of the things most likely to break are invisible to them:
whether the service worker actually takes control, whether the app renders with
the network off, and whether leaving it overnight rolls the day over correctly.
Those are properties of the *built* artefact in a real browser, not of the
reducer. `scripts/verify-pwa.mjs` drives the real build in Chromium so a
regression in any of them fails loudly instead of silently shipping a PWA that
won't install.

It is a separate command from `npm test` on purpose: it needs a build first,
so making it part of the default test run would make the fast feedback loop
slow and order-dependent.

## Generated icons

`scripts/gen-icons.mjs` draws the icons procedurally and encodes the PNGs with
a small hand-written encoder, rather than committing exported art or pulling in
an image library. Icons are a handful of circles and a gradient — well within
what a short script can draw — and this keeps the repo free of both binary
source files that can't be diffed and a dependency that exists only at build
time. The tuning (orb size, spacing, bloom) is readable as numbers in the
script, so changing the icon is an edit, not a round trip through a design
tool.

## Voice

The app never scolds. An unfinished day costs nothing: no red badge, no guilt
message, no "you missed 3 days" counter. The cost of the harsher version is that
people delete the app in week two, and the whole premise, building capacity
gradually, depends on them still being here in month two.

The owner found the writing too literal and, on 2026-12-26, chose "a touch of
magic" over plain or full fantasy: names, headings and big moments have
character, while buttons, instructions and errors stay plain. Full fantasy was
turned down because it is harder for someone new to follow. The open jokes stay in
character creation. `docs/WRITING.md` is the guide.

A new ability's offer opens with one line of flavor (`intro`). Settings lists every
ability at once, so it leaves that line out. `Unprepare` became `Put back`, and a
spell past its due date says `Due`, not `Was due`, because the date already says it.

## What it is for

Stated by the owner on 2026-12-24. A day holds only so much before you tire,
and habits form by following through. The game draws on both: a level 1
character has few spell slots for tasks or habits, earns more by using them,
and is never handed so many that the day overfills. Both tasks and habits
belong in a slot.

This is a design premise, not a scientific claim. The research on decision
fatigue is disputed, so product copy should not promise it as proven.

Cantrips keep earning XP, and streaks earn a bonus. Cantrips can currently be
farmed for levels; the numbers are to be balanced later.

Progression is to be balanced on habit-formation research, so that the top
level is not reached quickly and each step feels earned. The current curve lets
a consistent player reach level 20 in under two months.

*Out of date: there are no streaks. See Nothing repeats, and missed days don't count.*

A streak counts days on which any experience was earned, replacing the
full-day streak. Cantrips are a little credit for easy things; spell slots are
the main focus, whether a habit or a one-off task. Levels are meta progression.
A streak survives a single missed day. Whether habits also keep their own
streaks is open again (`docs/ROADMAP.md → Exploring: progression`). Not built
yet.

## Character creation

New players build a character before they see a slot: a name, a joke class,
when their day ends, and their first habits as spells. It is the one place the
app is openly irreverent. The jokes are about the genre and about ordinary human
chaos, and never about failing: *Voice* still holds once play begins. Classes
change which habits are suggested and how the app looks, and no rules, because
a class with rules would be something to get wrong on day one.

Every class is a spellcaster, so spells, cantrips and slots make sense for all
of them. Wizard, Cleric and Druid are free. The joke classes and building your
own are premium: the paid thing is identity, never capacity. Tier colours stay the same
under every class, since they carry meaning. Nothing is on sale yet, so locked
classes can be previewed but not chosen, and `?preview=premium` unlocks them for
review. That switch is not protection and goes away when the server can say who
has paid.

Chosen habits become rituals, since a habit someone wants to start is one they
want back tomorrow. Creation can be skipped or rolled at random, and a save from
before it existed is never interrupted or overwritten.

## Tomes

Ready-made sets for common goals, called tomes to stay distinct from the
Spellbook. Adding one copies its spells into the
player's spellbook and prepares nothing, so a tome can never make a day fuller
than the slots allow. The weight tome is about habits only: no calories,
weigh-ins or targets, which an app that never scolds has no business setting.
All tomes are free for now; whether any are premium is open.

## The header

A small app name sits above a row about the character: class crest and level,
name and class, streak and XP. Apps rarely carry a website-style header, since
the bottom tabs navigate, so the name stays small and the space goes to the
player.

## Agent skills

The engineering skills read their per-repo setup from `docs/agents/`. Issues
are tracked in GitHub Issues, where the code already lives, with the five
default triage labels. The skills expect architecture decision records in
`docs/adr/`; they are pointed at this file and the decision log instead, so
there is one record of decisions rather than two.

## Ideas versus decisions

The owner thinks out loud, so a passing remark could turn into a rule nobody
chose. `docs/agents/how-we-work.md` says how agents tell the two apart. It is
copied from the owner's `ai-project-base` template, with only the places
things are recorded changed to match this repo: this file and the decision log
instead of ADRs, and `CONTEXT.md` instead of `GLOSSARY.md`.

## Removed on 2026-12-25

The owner had the app restored to how it was before PR #4. It added content and
rules the owner had not asked for. The sections here on character creation,
tomes and the header describe what was removed, and none of it is in the app.
The plans for accounts and payment still stand. Anything rebuilt starts from the
owner's own description.

## Going commercial

*Changed 2026-12-28: no subscription, and accounts come later. See The path to the app stores.*

On 2026-12-24 the owner set a new direction: a freemium product with accounts on
Cloudflare and paid subscriptions. This reverses *No accounts, sync, or
backend* above, which was right for a personal tool and cannot support a paid
one. The plan and the open questions are in `docs/ROADMAP.md`. Until the
backend ships, the app behaves as the README describes.

## The progression specification (2026-12-25)

The owner supplied a product and progression specification and set it as the
direction. Where it differs from earlier decisions, it wins: one slot at level 1
instead of two, every spell costing one slot instead of tiers, curated cantrips
instead of typed ones, 10 XP once a day with no streak bonus, and a day ending
at local midnight instead of 3am.

Judgement calls made while building it:

- A first-version save keeps its earned level. XP is set to that level's new
  threshold, so the much lower thresholds don't jump anyone several levels.
- Its typed cantrips become ordinary spells unless they match the catalog.
- The first version's save is read and never changed.
- Book spells repeat at their suggested cadence. *Changed the same day: see
  Nothing repeats.*
- Reminders are not built. They need a server or platform scheduling the app
  doesn't have, and the specification keeps unavailable features out of view.
- Later-release abilities are not shown anywhere.

## Answers while planning the rest of the specification (2026-12-25)

- Accounts, backup and paid sync are still wanted, after the daily planner. *Changed
  2026-12-28: see The path to the app stores.*
- The owner will use it, and a few other people will try it without help.
- There is no separate end-of-day review screen. Today and preparation cover it.
- Difficulty steps are called tiers, as the specification calls them.
- Reminders are built with the accounts work. *Changed 2026-12-26: see Reminders come
  before accounts.*
- The next release is specified in full. Each later ability gets one rough
  ticket, detailed when it is closer.
- A ritual is one repeating spell with a preparation checklist, not a group.
- The concentration timer counts up.
- The owner writes the book achievement requirements.
- The paid classes ticket is closed. What is paid is decided with accounts.
- A ritual's checklist does not have to be finished for the ritual to count.
- The concentration timer keeps counting while the app is closed. Its time is
  not saved to history.
- "Longest sustained practice" is the longest run of weeks with at least one
  completion, so one missed day does not end it.
- *Changed on 2026-12-26: see Each section has one job.* A mastery review waits on the Character screen. It never pops up after a cast.

## Judgement calls while building the tickets (2026-12-25)

- Concentration ends when the spell is cast, removed or moved, and at midnight,
  because yesterday's plan can no longer be cast.
- The timer is worked out from the clock when it is shown, so nothing has to
  run while the app is closed.
- *Changed the same day: see Nothing repeats.* A ritual stays suggested after its date until it is cast. Otherwise a yearly
  one with no free slot that day would be gone for a year. Weekly and monthly
  spells without a checklist are suggested only on their day, as before.
- A checklist belongs to one prepared occurrence, so removing a ritual from the
  plan drops its ticks.
- A new ability is offered on the Character screen, marked by a dot on its tab,
  one at a time. "Maybe later" moves it to a list of switches there and it is
  not offered again, so an answer is never nagged.
- A target's unit is read from its wording ("5 pages"). Amounts are only added
  or compared within one unit, and a target with no number is ranked by tier.
- Weeks start on Sunday, as the day picker does.
- Practice days and eligibility are worked out from the history instead of
  being stored, so undo and past records can never disagree with them.
- After Keep the mastery question returns in 90 days, after Adjust in 30, after
  Later in 14. Turning a cantrip back into a spell counts as Keep.
- *Changed the same day: see Nothing repeats.* Only daily and weekly spells can become cantrips, because a cantrip's schedule
  is a set of weekdays. The app can't judge whether an action is small and has a
  clear finish, so the player writes the least they will do and confirms it, for
  book spells as well as their own.
- A learned cantrip is the same spell with a flag, not a copy. That is what keeps
  its ID and history, and what stops one date counting twice.
- *Changed the same day: see Walking and reading are plain spells.* Custom ladders
  are for spells without a built-in one. Turning the ability off hides the tiers
  and keeps them.

### Levels 11 to 20

- A multi-day spell records what each session actually did. A shorter session
  counts for what it was, and the usual amount changes only if the player ticks
  the box. Reaching the total asks whether it is finished; it never closes itself.
- Finishing a goal, challenge or campaign gives no XP, only an entry under
  Accomplishments. Each session already earned its day. Reversed the same day:
  see *Everything gives XP*.
- Something finished today is unfinished again if the cast behind it is undone.
  From the next day it is permanent, so later edits can't take it away.
- *Removed the same day: see Nothing repeats.* A spell pencilled in for a date holds no slot there. It appears first when that
  day is prepared, and is dropped if the day passes.
- A combination too big for the free slots preselects what fits, in order, and
  the player changes it. Its cantrips are on Today anyway.
- The challenges and their numbers (50 and 100 castings, 52 weeks, ten themed
  casts) and the themed spells are first guesses. The specification asks for them
  but doesn't list any.
- Leaving a challenge removes it, with no record that it was left.
- A signature spell's artwork is one of six drawn emblems, not an uploaded
  picture. Storage on the device is small and has no backup.
- A book is recognised as mastered from three activities up. Otherwise a custom
  book of one would count.
- A campaign suggests one spell: the next in its first unfinished milestone.
- The Archmage record is worked out from the history, so it goes on growing.

## The XP bar has ten steps (2026-12-26)

The owner asked for increments, so there is something nearer to aim for than the next
level. Small gaps split the XP bar into ten even steps. A step is always a tenth of
the way to the next level, never a set amount of XP, so the bar looks the same at
every level and still works if the level totals change. The amounts stay in the text
under it.

## You press a button to level up (2026-12-26)

The owner said "We should have some fanfare around leveling up. It should happen and you
should hit a button to initiate the level up", so that "it doesn't interrupt any actions.
And it's not obnoxious", and so nobody misses it by looking away after a tap.

Before this, a pop-up opened over whatever was being ticked off. Now:

- **Waiting is quiet.** The XP bar stays full, its text says "You reached level 6", and a
  **Level up** button is there. Nothing keeps pulsing, counts or opens.
- **The whole level bar is the button, for now.** Beside the bar, the button made it shorter
  just as it filled. Around the bar alone, the owner said "something is off there". So the
  crest, the bar and its text stay exactly where they were on one purple button, with its
  label on the rank's line and a small **XP log** button in the corner. The owner picked this
  from three pictures, then said of it: "I don't necessarily love it. It's just better than
  what we have." The other two are kept to come back to: a small button above the bar's right
  end, beside the rank, and the crest turning gold with an arrow to tap. Changing it means
  `.level-ready` in `src/styles.css` and its button in `src/components/TopBar.tsx`.
- **Filling the bar gets a moment of its own,** under two seconds. Light runs along the bar,
  a spark leaves each step, the crest gives a small hop and the button opens out behind it all.
  The owner asked for "a little animation or recognition that it's full now". It plays once,
  never when the app opens, and waits if a pop-up is covering it. With reduced motion the
  button is simply there.
- **It never runs out.** XP keeps adding up while a level waits, and the extra counts
  towards the next one.
- **The level starts when it is claimed.** Slots, cantrips, skill points and abilities all
  follow `level` in the save, which is the claimed level. What the XP has reached is worked
  out from the XP, so nothing new is stored.
- **The fanfare is about two seconds, and the result stays.** The old crest gives way to the
  new one, then what the level gives is listed until the player closes it. Continue is
  there from the start. A new rank gets a bigger one.
- **Levels are claimed one at a time,** so each one says what it gives.
- **Undoing takes back a waiting level, or a claimed one.** Reaching a claimed level again
  gives it back without asking, since it was already celebrated.
- **It is flat, like the rest.** Rays, a ring and sparks are plain shapes with no glow. With
  reduced motion the new crest is simply there.

The button is the owner's. How the rest works is `status: proposed`.

## Everything gives XP (2026-12-25)

The specification proposed 10 XP once a day, for testing. In use, the owner
found it made no sense: one cast reached level 2, and everything after it gave
nothing. The owner chose to try this instead:

- A spell gives 10 XP, a cantrip 2, and finishing a goal, challenge or
  campaign 20. An unplanned extra gave 2 until "Also done" was removed.
- Undoing something takes its XP back, including a level it caused.
- *Changed on 2026-12-26: see Faster levels.* Level totals rise to match. Level 2 takes about three days, and level 20 about
  a year of filling every slot and doing every cantrip, or 18 months at two
  thirds of that. The specification's 18 months assumed one cast a day.

The owner expects other things to give XP later. Each is one more term in
`xpEarned` in `src/game/state.ts`.

Judgement calls made while building it:

- Only today can be undone, so a level reached on an earlier day is never lost.
- An earlier save keeps its level and how far into it the player was. Whatever
  was already completed that day is paid at the new rate.
- Mastering a whole book is recorded but gives no XP, since it wasn't in the
  numbers the owner chose.

### Preparing for tomorrow

`status: proposed` on 2026-12-25. The owner said "You should get XP for preparing for
tomorrow". The numbers are a starting point, not the owner's:

- 2 XP, the same as a cantrip, once a day. It comes with the first spell prepared for
  tomorrow, and more spells don't give more, so it never pays to overfill a day.
- "Same as today" and "Move to tomorrow" count. Unpreparing everything the same day
  takes it back. Once the day is over it is kept, whatever happens to the plan.
- The XP shows on Tomorrow once it is earned. Nothing says it was missed.
- It is recorded on the day it was earned. Working it out from tomorrow's spells would
  take XP nobody was given, from a save made before this or a spell moved there days ago.
- Level totals and saved XP don't change, so `CONFIG_VERSION` stays the same.

### The XP log (2026-12-26)

The owner said "We should have a log of what you got xp for". Tapping the XP bar at the
top opens it. How it stays true:

- What is paid and what is listed both come from `xpEntries`, so they can't disagree.
  Nothing new is stored for each entry, and undoing something takes it off the list.
- It always adds up to the player's XP. A save from the first balance was moved over as
  one amount, so days before that can't be itemized. They are one line, "Other XP", and
  so is XP from the debug buttons.
- `xpFrom` in the save is the first day that can be itemized. Saves from before it was
  kept use the day the current balance began. If the days since then come to more than
  the XP, the oldest are left out, because they must have been paid the old way.
- A future change to what things give has to set `xpFrom` again, as `rebalance` does.

### Explaining XP (2026-12-26)

The owner said "we need to explain the xp rules to users somehow", and left open whether
as they happen, in setup, as hints or in the UI. `status: proposed`:

- The amount shows for a moment by what was tapped. It lies over the page, so nothing
  moves. If what was tapped has gone, it shows by the XP bar. With reduced motion it
  appears and goes without moving.
- XP from something in a pop-up shows once the pop-up closes, or it would be behind it.
- Undoing shows no "-10 XP", because that would read as a penalty. The bar goes back.
- A screen reader hears one total after a pause, so ticking off several cantrips in a
  row isn't several interruptions.
- The XP log starts with what gives XP. Finishing a goal, challenge or campaign is listed
  once the player has that ability. Both take their amounts from `XP` in the config.
- Setup stays without the numbers, to keep it short.

### XP by tier (2026-12-26)

The owner said "I think we definitely have to vary XP by tier. You get more for
accomplishing higher tier things". The numbers are `status: proposed`:

- A spell or ward gives 10 XP at tier 1, 12 at tier 2 and 15 at tier 3. Anything the
  player wrote gives 10.
- Custom tiers count the same way and stay at 15 above the third, so writing nine of them
  doesn't pay more.
- The steps are small so that the easy version is still a good choice on a tired day,
  which is why every tier gave the same before. Nothing compares the two: the prompt to
  move up doesn't mention XP, and the XP log lists 10 first, with more for higher tiers.
- Each cast keeps what it gave, in `xp` on the day's record. A cast from before this has
  none and gave 10, so past days, the log and undo stay right.
- *Changed the same day: see Bonuses for finishing a day.* The totals from level 13 on went up a little, or moving everything up would reach level
  20 in under 5 months. It now takes 160 days if every spell moves up as soon as it can,
  180 if half do and 206 if none do. At two thirds, with half moving up, it takes 269.
- A save already at a level keeps it, topped up to that level's new total if it is short.

### Bonuses for finishing a day (2026-12-26)

The owner said "we should give you a bonus for completing everything in a day and completing
everything across multiple days", and why: "if you're going to have a busy day, you need to
minimize what you're trying to do", "don't overcommit, but also we want you to do the
things". The amounts and the rules below are `status: proposed`:

- Doing everything prepared for a day gives 5 XP, wards included, however much it was. That
  is less than any spell, so it is never worth more than doing one more.
- What's prepared when the last of it is done is what counts. Taking a spell off
  a busy day can finish it, at any hour, and adding one after it is finished
  costs nothing, done or not. Undoing part of it takes the bonus back until it is done again.
- A ward marked held the next morning can finish yesterday.
- Every third finished day gives 10 XP more. The days needn't be in a row: a day that wasn't
  finished, or had nothing prepared, changes nothing. A streak would make one bad day cost
  the most, and nothing here should cost anything (see Nothing repeats, below). If a day
  isn't finished the 10 is not lost, it comes with the next one that is.
- The app never shows a bonus that wasn't earned, or how many days until the next.
- Days from before this don't count. A save short of its level's new total is topped up, as
  before. A level from 13 up that was reached but not yet claimed can need a little more.
- The totals from level 13 on went up to match. Doing everything reaches level 20 in 178
  days if half the spells move up a tier, 160 if all do and 201 if none do. Two thirds
  takes 267.

What all the XP together rewards, checked at the same time:

- Three of three done gives 35 XP and three of four gives 30, so an honest plan beats a
  hopeful one. Four of four gives 45, so doing more beats planning less.
- One easy spell a day earns the bonus but only 15 XP. Five earn 55.
- An easier version that lets you finish the day gives as much as tier 3 on a day you don't.
- Five cantrips cast three times give 30 XP with no spell done. Left alone, because
  small things done are still done, but it is the first number to lower if levels come
  from cantrips more than spells.
- Someone can write their own tiers and always cast the top one, for 15 instead of 10.
  Left alone, because the only person it fools is the one doing it.
- Finishing a multi-day spell gives 20 XP however small its total is, so one that takes a
  single day pays 30 where a spell pays 10. Not fixed here. It is the largest gap, and
  asking for a few separate days before the 20 would close it.
- One big spell split into two small ones pays twice. It costs two slots, and smaller
  spells are what the app would suggest anyway.

### Faster levels (2026-12-26)

The owner said "I feel like a year might be too long. Progression even at level 10 I'm at
feels slow", and agreed to the pace below. The exact totals are `status: proposed`.
*Changed the same day: see Bonuses for finishing a day for the totals from level 13 on.*

- Level 20 takes 180 days of filling every slot, casting every cantrip three times, a side
  quest and preparing for tomorrow. Two thirds of that takes 269. It was 335 and 503.
- Levels 2 to 6 stay as they were. A level around 10 takes about two weeks at two thirds,
  and the last ones a little over three. They took four weeks, and up to eight or nine.
- Without repeating any cantrip, level 20 takes 230 days of everything else.
- Every total is the same or lower, so XP is left alone and a level can only go up. The
  new levels wait for the **Level up** button, like any others.
- `CONFIG_VERSION` stays the same. An older build still open in another tab would take a
  higher version for a save from the first balance and convert its XP wrongly.
- Casting in such a tab works the level out by the old totals, so it shows lower there.
  The XP is right, and the new build puts the level back when it next loads.

### Cantrips that repeat (2026-12-26)

The owner said "maybe cantrips can be done multiple times", because "like water needs that
it's not just once", and agreed to this. The defaults are `status: proposed`:

- Today says "3 today", never "3 of 8". There is no target to fall short of.
- The owner then said there should be a maximum, and that each starter cantrip should have
  a range that makes sense for it. Water is 8, reading a page 5, flossing 2, making the bed
  and keeping the phone out of bed 1, and the rest 3. They are in the catalog as `limit`.
- A cantrip learned from a spell starts at once a day. **Most you can cast it in a day**,
  inside each cantrip, changes any of them, up to 10. It replaced an on/off switch: off
  became once a day, and on became three or the cantrip's own limit, whichever is more.
- The first three casts a day give 2 XP each. Later ones count without XP, so water can't
  earn more than a spell, and a higher limit never changes how fast levels come.
- Lowering a limit keeps what was already cast that day.
- A tap always adds one, so a mis-tap needs its own **Undo** beside the count. It takes
  back one cast and any XP that cast gave. Its place is kept free, so nothing moves.
- Practice, mastery and the Progress grid count days, so repeats don't speed them up.
- A cantrip that can be cast again has a plus. At its limit it gets the check and line of
  any finished one, and only **Undo** still works. Nothing says how many are left.

### A picture for each cast (2026-12-26)

`status: proposed` on 2026-12-26. It has no log entry until the owner settles it.

Hidden the same day. The owner said: "Let's hide the cantrip icons in their current state.
It's close but not quite what I wanted". What was off isn't known yet. Everything below is
still in the code, behind `PICTURES_SHOWN` in `CantripRow.tsx`. Until it is back, a tap gives
a small flash and Today says "3 today", as before.

The owner asked for "a fun little animation" on a tap, such as an animated water glass that
will "animate in and then kind of stay as a counter".

- Every starter cantrip has a picture, in `CantripPicture.tsx`. A retired one keeps its own,
  and one the player wrote or learned from a spell has a spark. A test fails if a new
  starter cantrip has none.
- The pictures use the cantrip color, violet and a pale line. Gold stays for progress.
- Empty places are never drawn, for the same reason Today never says "3 of 8".
- Each place is set from the daily limit, so earlier pictures and the row stay still as more
  arrive. They get closer on a small phone. "3 today" stays beside them, because seven
  glasses are hard to count at a glance.
- It arrives at almost twice its size for under a second, because at 20px the motion is too
  small to see. Each one moves on its own, so quick taps don't wait. Undo fades one out.
- With reduced motion it is simply there. A screen reader hears the count after a pause.
- One done once a day shows its picture at the end of the row, beside the usual check.

### Cantrips apart from the skill tree (2026-12-26)

`status: proposed` on 2026-12-26. It is on the preview site for the owner to judge, and
has no log entry until they settle it.

The owner doubted that cantrips had stayed aligned with the skill trees, and asked whether
they need to be, or could be "a pretty basic set of things": "like 20 defaults, and then
you can add ones". They had drifted. Strength had none, Kinship had one, and the skill
tree never showed cantrips at all, so the branches only sorted the Add list.

- There are 20 starter cantrips, apart from the books. The ten there were are all kept, and
  wiping the counters is back. The new names, limits and order are drafts.
- They were one long list at first. The owner found that "kind of unwieldy", said the
  simple list "was just an idea", and thought "category drop-downs could still make sense".
  So they are in five that open and close, in the Spellbook and in setup: Health, Self-care,
  Home, Mind and People. The names are a draft. They aren't the skill tree's branches,
  because half the cantrips would fall under Vitality and none under Strength or Wards.
- The owner then said "we need to be sure our cantrips aren't actually skill sized tasks",
  with doing the dishes as the example. So a cantrip takes a minute or two,
  needs nothing first and is as small on a bad day. Six were bigger. Five minutes of
  stretching, walking or tidying became one minute, two minutes and "Put one thing away".
  The dishes, the counters and the plants became one of each. "Do the dishes" is now a
  spell in Hearth. The test and the new names are proposed.
- Anyone who has one of the six keeps it, with its limit and history. The small ones are new
  cantrips, because renaming the old ones would change what was already done.
- **Add your own** takes a name and a daily limit, and earns XP like any other. It opens a
  sheet, so the keyboard stays away until the name is tapped. This reopens the earlier
  choice of a curated catalog only.
- One the player wrote can be renamed or deleted. What was done keeps its name and XP, and
  the place it had today opens tomorrow, so deleting never makes room for more XP.
- A name that is on the starter list adds that one, so there are never two of the same.
- On the Progress grid cantrips have their own group. One learned from a spell stays in
  that spell's row, so its history isn't split.
- Mastering a book on the skill tree now takes only its spells.
- Levels come exactly as fast as before, because the places for cantrips and the three
  paid casts a day are the same.

## A warmer opening

`status: proposed` on 2026-12-25. It is on the preview site for the owner to
judge, and has no log entry until they settle it.

The owner said that opening on "What matters today?" felt cold, and that the
small text made no sense. They then described the flow they want: pick a few
things to try, then do a first prepare that works as it will later, choosing one
of them as the focus.

The proposal says what the app is before asking for anything, and explains slot,
spell, prepare, cast and cantrip where each first appears. Picks go into the
spellbook and none is planned. No text field shows until "Add your own" is tapped,
so the keyboard never covers the choices. The first prepare opens the app's own prepare
sheet, so onboarding can't drift from the real thing. Cantrips
work the same way, as the owner asked: pick any number, then choose the ones to
start with, and the rest wait in the Spellbook, turned off. With no more
picks than places, the choosing step is skipped. The first focus is worded
as a choice for today only, since the owner wants switching to cost nothing. The
planning question goes, because nothing uses its answer. The setting on the Character screen went
too on 2026-12-26: the owner pointed out that choosing evening never stops anyone
planning in the morning.

The suggestions were rewritten the same day. The owner found some, such as
"Complete one lesson", both vague and specific, and wants the list to show what
the app is good for and how big a day's task should be. So each is something
people already want to do, fits in one day and has a clear end, and the step says
so in one line. Kinship is a fourth starter book, for people. Cantrips that are no
longer suggested still work for anyone who picked them.

On 2026-12-26 the owner asked for more of the basics in setup: that you never have to use
every slot you unlock, the bonus for finishing everything you planned, how to cast, what
spells, wards and cantrips are, a look at the skill tree, and what gives XP. How it is done
is still a proposal:

- **Learn, then choose, then look ahead.** The opening and the three kinds come
  first. Picking and preparing follow, and the skill tree and XP come last.
- **Each kind has one to try, on one screen.** The owner asked for a ward and a cantrip to
  practice beside the spell, and to say that a cantrip can be done several times. They use the
  buttons from Focus, so they teach the real gestures, and the cantrip counts up. Nothing is
  saved, uses a slot or gives XP. It offers a tap after two holds that were let go early. It
  comes before picking so that people who skip picking see it too.
- **The skill tree is the real screen**, faded and not tappable, so there is no picture to
  redo when it changes.
- **The XP list is the one in the XP log**, so the two can't disagree. Since 2026-12-29 a practice
  day takes its place: see *Setup teaches by doing*.

Setup is now seven screens, or eight for someone who picks more cantrips than they have
places for, so its length is the thing to watch. The opening
also said slots stop at five, and they stop at six.

### Back and Next in one place

On 2026-12-28 the owner asked for a way back in setup, "in case you want to go back and change
your mind or you misclick", and for Next to stay in one place. How it is done is a proposal:

- **One bar at the bottom of every step**, with Back on the left and the button that moves on
  beside it. That button keeps its right edge and height on every step, whatever it says. The bar
  stays in view while a long list scrolls. With large text or a very short screen it sits at the
  end of the page instead, where it can't cover anything.
- **Back goes to the step they came from**, which isn't always the one before in the list, because
  some steps are skipped. Android's Back and Escape do the same.
- **Going back undoes nothing.** Picks, the prepared spell and the cantrips stay as they were, and
  are changed by tapping them again.
- **"Add your own" moved to the top of the list**, beside the box it opens, so the bar holds only
  Back and Next. While the box is open it says Cancel, since "Back to list" next to Back would be
  two kinds of back.

### Setup teaches by doing

The owner wanted the empty part of each setup screen used "for onboarding content", and turned
down drawn scenes that only filled it. They saw pictures of four screens and said "ok release that
version" on 2026-12-29. They chose the screens. The details below are Claude's:

- **The opening has a sample list and one slot.** Choosing one thing shows the idea that two
  paragraphs used to explain. The first line still says what the app is, and the button that moves
  on is always ready, so nobody has to try it.
- **The first spell is chosen on the page**, with what happens next under it. It used to open the
  Prepare pop-up, which hid the slot being filled. People meet the pop-up on Focus instead.
- **Cantrips show as they will on Focus** while they are being chosen.
- **XP is a practice run of their own first day**, with the real buttons, so a spell is held and
  not only tapped. The amounts come from `config.ts`. It leaves out the bonus for every third day,
  planning tomorrow, and that a cantrip can earn more than once. The XP log has all of it.
- **No screens were added**, and nothing tried here is saved, apart from the real choices.

## Side quests

*Out of the app since 2026-12-28: see Quests and campaigns are out for now.*

`status: proposed` on 2026-12-25. They are on the preview site for the owner to
judge, and have no log entry until they settle it.

The owner said there should be side quests but not what one is, and chose to try
two kinds: a one-time task the player writes, and an optional suggestion from the app.
Both are the same thing once taken on, so there is one place for them on Today.

Starting points to test, none of them chosen by the owner:

- **The suggestion looks like an offer**, since 2026-12-27. The owner said it "almost looks like an
  item you've already added". So it has a dashed edge, as an empty slot does, and two buttons. Only
  one taken on has a box. There is none on the first day, while the first quest is on offer or beside
  a tip about quests, when one offer is enough.
- One at a time, and at most one done a day. A list of them would be a second plan
  beside the slots.
- No slot, and 2 XP, the same as a cantrip, which uses no slot either. Paying more
  would make side quests a way around the slots.
- One the player takes on waits until it is done or removed, because losing something
  they typed at midnight would be worse. Nothing says how long it has waited.
- A suggestion that is ignored is replaced the next day, with no record of it.
- It is chosen before it is done, so it is not "Also done" again.
- The suggestions are drafts, in `src/game/sidequests.ts`.

A finished one is stored as an extra, the record "Also done" used. If side quests are
taken out, the history and XP stay right and no save has to be converted.

## Quests

*Out of the app since 2026-12-28: see Quests and campaigns are out for now.*

`status: proposed` on 2026-12-26. The owner said "Let's try it" to the design, so it is on the
preview site to judge. It has no log entry until they settle it.

The owner wants something in the app that stands for a project, such as Christmas shopping
with tasks for each person. What they said along the way, which the design follows:

- No dungeon, and nobody's gift locked behind someone else's. A project is made for one
  occasion, not something to repeat. So nothing in a quest is locked and it is only done once.
- Building one needs a wizard that asks who you are shopping for, or a way to build it yourself.
- Open tasks all show on the first tab in some form.
- No Quests tab other than for managing them, and tasks are only completed on the first tab.

Starting points to test, none of them chosen by the owner beyond trying them:

- **One line for each quest, with its next task.** Twelve gifts would bury the day's spells.
  The line opens the whole list, where any task can be done, so the order is only a suggestion.
- **A ticked task stays on its line for a moment**, so a slip can be undone where it was made,
  and a second tap can't tick the next one.
- **Under the cantrips**, since 2026-12-27. They were above, and the owner wondered about switching
  the order. The cantrips are part of the day's plan and quests are extra.
- **No slot.** A slot for the whole quest hides what is left to do, and one for each task would
  take a day's plan for small things. The side quest already worked this way, so it is now the
  last line of the same list instead of a section of its own.
- **XP has a limit, because a list can be as long as someone likes.** 2 for a task, for the
  first three in a day with the side quest among them. Finishing gives 20 after work on 5
  different days, and a day only counts towards one finish, so several finished
  together pay once. Two that overlap both pay if each had 5 days of its own. That
  averages 10 a day at most, as much as one spell. Doing everything now reaches level 20 in 165
  days instead of 178, and two days out of three in 247 instead of 266.
- **Editing can't complete anything**, by the rule in *Each section has one job*. The editor's
  list has no boxes, and the rules ignore a finish date that comes from it. A quest whose last
  open task is taken out waits on Focus with a box to finish it. One finished today can
  still be edited that day, in case something was forgotten.
- **Set aside, not failed.** It leaves the first tab and waits, with no date on it.
- **The templates are drafts**, in `src/game/quests.ts`. Each makes a list to change, and the
  wizard ends in the same editor used later.

The level 19 campaigns, projects split into milestones, are left as they are. Quests may
replace them. Ready-made campaigns are a separate thing: see below.

A finished task is stored as an extra, like a side quest, so the history and XP stay right if
quests are taken out.

## The intro quest

*Out of the app since 2026-12-28: see Quests and campaigns are out for now.*

`status: proposed` on 2026-12-26. The owner had the idea: "an intro quest that works as
further on boarding with things to try and checkout in the app". It is on the preview site as
a trial for them to judge, and has no log entry until they settle it.

"Learn the ropes" is offered on Focus when setup ends, on a card that says what a quest is, with
**Accept quest** and **No thanks**. It used to start by itself, and the owner found quests
"a little un introduced". They want this one kept on the first day, as "integral to your first
experience", and no forced tutorial. They agreed to try the card. Starting points to test, none
of them chosen by the owner:

- **The first step is "Check this box"**, the only one ticked by hand. The owner suggested a quest
  that says "Hey, these are quests. Check the boxes." It counts as a task like any other.
- **What was already done is left out** when it is accepted later, except looking at the skill tree or
  the XP log, which nothing records. A step still to do has a dot, because an empty box asks for a tap.
- **The other steps complete when the player does the thing**, wherever that is. Ticking a box to say
  you cast a spell would teach nothing. Tasks are otherwise only completed on Focus (*Each section has one job*), and
  that still holds for anything ticked by hand: these steps can't be.
- **A step stays done if what did it is undone.** It was tried, which is the point.
- **Show me goes to the screen** a step is done on. Steps done on Focus itself have none.
- **It is offered once.** No dot or reminder. The offer stays on Focus until it is answered, and
  waits in Messages after a no. Once accepted, it can be set aside or deleted.
- **The usual quest XP**, 2 a step for the first three a day, so there is no rule of its own
  to explain. Three steps on the first day add 6 of the 30 XP level 2 needs.
- **The name, the nine steps and their order are drafts**, in `src/game/intro.ts`.

Only people finishing setup are offered it. Everyone else can bring up the offer from Debug.

Setup is unchanged for now. If this works, its last two screens, the skill tree and what earns
XP, could go, because two steps cover them.

To take it out, remove `src/game/intro.ts` and what imports it. Finished steps are stored as
extras, so XP stays right.

## Tips and messages

*The tips went on 2026-12-28 with the quests and campaigns they were about. Messages stayed: see
Quests and campaigns are out for now.*

`status: proposed` on 2026-12-27. The owner asked for "a notification thread somewhere so if
someone closes something in haste they can still find what it was", with news "like if we add new
features". They also set the limit: use good practice for teaching, "but not bother people and ping
them constantly". They picked the **Messages** page from two choices, to start with. The rest is
Claude's and on trial, with no log entry until they settle it.

**Tips** teach a feature where it applies:

- **After something the player did, not on a schedule.** Quests of their own come up once the first
  quest is finished. Campaigns come up beside a free slot once there are two, because with one slot a
  campaign takes the whole day. A week of daily messages was the other idea, and it would talk about
  things people have no use for yet.
- **Once each, at most one a day, and never for something already used.** One left alone is gone the
  next day, or once the thing is used. A rest day has none. No sound, buzz, dot or pop-up.
- **None while the first quest is on offer**, so there is one thing to answer.
- A tip appears when Focus is opened, not while it is being used, so nothing moves.

**Messages** is a page in Character, since that is where things about the app go:

- It keeps tips, milestones, level ups and news, newest day first. A tip there can still be acted on.
- **Only news gets a dot**, and opening the page clears it. A dot for a tip that was just closed
  would be a second ping. New players aren't told about what was there when they came.
- **The other choice was an envelope at the top of every screen.** It is easier to find, but it
  is always asking, and it needs the room the level bar uses.
- Level ups are worked out from the level log, so old ones are there too. Milestones closed before
  this page existed aren't.

To add news, put it first in `NEWS` in `src/game/messages.ts`. Keep it for a new feature someone
would want to know about, not for every change.

**Cantrips fold**, from their heading, and stay that way until opened. The owner asked about
shortening the list. It is two to six long, so a way to put it away does more than a shorter one.

To take tips and messages out, delete `src/game/messages.ts`, its test, `Tip.tsx` and
`Messages.tsx`, then `messages` on `GameState`, and whatever then fails to build. The offer of the
intro quest lives there too, so setup would start that quest itself again.

## Ready-made campaigns

*Out of the app since 2026-12-28: see Quests and campaigns are out for now.*

`status: proposed` on 2026-12-26. They are on the preview site for the owner to judge, and have
no log entry until they settle it.

The owner suggested "preset daily spell selections like a big multi day set play", with 75 Hard
and Clean Mama as examples, leaned towards calling them campaigns, and asked where things like Dry
January fit. They chose that campaigns share the Quests page. They haven't said which ones to have, so the
first set is small. The rest is a starting point too:

- **Two kinds.** A plan lays out each day, and the next one waits until this one is done. A month
  holds one ward or spell and counts the days it was done.
- **They use slots.** Unlike a quest's tasks, these are the day's plan, so they are prepared like
  any spell and give the same XP. That also keeps them honest about how much fits in a day.
- **They prepare themselves,** as far as the free slots go, for today and tomorrow. Repeats go
  first. Each date is filled once, so what is taken off stays off. What it puts there by
  itself doesn't count as the player preparing for tomorrow.
- **Nothing starts over, and no gap is shown.** 75 Hard restarts after one bad day, which is the
  opposite of what this app is for. A day off moves a plan along by a day, and a month only
  shows the days that were held.
- **A month ends by itself,** since holding off has no last task. Its last day can be marked the
  next morning, and one with nothing done just ends.
- **Moving up a month's spell moves the month,** and the days done with the easier one still count.
- **Steps of a plan aren't in the Spellbook.** Fourteen one-off jobs would bury the player's own.
  The cost is that washing the sheets in a plan doesn't count towards the skill tree.
- **A step can be left out,** because no plan suits every home. The last one can't, since only
  Focus completes anything.
- **Finishing gives 20 XP** after work on 5 different days, as for a quest. A day counts towards one
  finished campaign only, so a month for every spell at once pays once. Doing everything
  reaches level 20 in 164 days with a week-long one always under way. It was 167 with only the
  two-week one, and 165 with none. Two days out of three takes 244, where it was 250 and 247.
- **The first set was three:** a dry month, a month of any one thing, and two weeks of small house
  jobs in our own words. A month of anything is there so the app needn't list every challenge
  people do.
- **Twelve week-long ones came next.** The owner liked "containing repeated things into a box
  like a campaign", and "week long resets". They named spring cleaning, a summer one, stop and
  smell the roses, gratitude, a budget, resets for each room and more vegetables. The house and
  sleep ones are Claude's. The text is a draft, in `src/game/campaign-weeks.ts`.
- **Each day says how to do it.** The owner: "You don't have to do the prep work of learning what
  to do. We will chunk the task down to manageable bits and give it to you." How to do it is
  under ⋯ on Focus, on the Concentrate screen, and beside the next day of the plan. The
  first two also give a smaller version for a hard day, which counts the same, as a spell's own does.
- **Nine longer ones came after:** home, a loop of house jobs, letting things go, dinners, money,
  sleep, phone, a first 5K and lifting. The owner asked for most of them, to "build these things
  and test them for now maybe we currate and pull some back or put them into the level progression
  later". The text is a draft, in `src/game/campaign-programs.ts`. It is in our own words, with
  our own steps. No expert has checked the running, lifting, sleep or money ones, and nobody has
  cooked the dinners.
- **Runs and lifting sessions leave a day free after each,** whoever prepares it, because rest is
  part of the plan. The lifting one never sets how many times to do a move.
- **What you may need to look up is folded away,** such as recipes or how to do a squat. It opens
  before starting, on the campaign and from ⋯ on Focus.
- **The money one stops at day 14.** What to do with what is left over depends on yes and no
  answers and on payday, and a plan can't ask or repeat yet.
- **A quest board features three for the time of year.** The owner: "a sort of job board that gets
  updated based on the time of year. Totally optional". It is at the bottom of Quests, since
  choosing is management. Nothing on it runs out, no campaign is locked out of season, and
  nothing announces a change. Seasons are flipped south of the equator, so a button there says
  "It's summer where I am" instead of the app working out where someone is. That one choice is
  kept with the settings. The picks are Claude's, in `src/game/board.ts`.
- **One plan and one month at a time.** The owner: "We should probably limit what you can commit
  to in a week." The numbers are Claude's, in `RUN_LIMITS`. Starting another says which one it
  ends and does it in the same tap, so nobody is stuck with a choice. A plan that was ended can
  go on from the day it had reached. A month set for later lets the one under way run up to it. Ones already under way when the limit came in carry on.
- **One can be retired** by marking it so in its list. It is no longer offered, and anyone in the
  middle of it can finish.

### The map

`status: proposed`, a trial. The owner wanted a campaign mapped like the daily rewards in other
apps: "a little like linear progression you work through, like you're actually progressing in an
adventure", with "a little status of where you are in the whole thing". Of three drawings they
said "Go with B for now, but keep all the rest as concepts. I'm not sure yet." B is the whole
plan on one screen, as stops on a path that winds back and forth.

- **Daily rewards push people to come back, and this doesn't.** The path moves on when a day's
  work is done, not when a day passes. There is no countdown, no prize on the stops and no mark
  for a day off.
- **The path is gold as far as you've come** and purple from there, as in the rest of the app.
- **It is for looking.** Tapping a stop shows what it holds. Steps are only done on Focus.
- **A day that was left out keeps its number** on the finished part of the path, so the line has no break.
- **A row on the Quests page has the same path as a line of dots.** The words under it say the
  same, for anyone who can't see it.
- **A longer plan can name its parts,** such as a room each, with `parts`. Each starts a row.
- **Before starting, a plan is still a list,** because that is when someone reads all of it.
- **Months have no map yet.** They end on a date, so stops for the days still to come would turn
  into gaps.

The two kept as concepts: a trail that winds down the page with every day's task beside it, which
is easier to read but takes scrolling, and a small landscape above a list grouped by part.

An ended campaign stays in the save, so the Progress grid can still name its row.

## Quests and campaigns are out for now (2026-12-28)

The owner, before sending the app to friends: "I'd say we remove campaigns and quests for now as a
concept". They are more to maintain, and "they're just extra tasks packaged". "I want to test the
core experience and flow and stickiness." So the first friends see spells, wards, cantrips, levels
and the skill tree, and what they do with those isn't mixed up with anything else.

What went: quests, side quests, the intro quest, the ready-made campaigns with their map and
board, the level 19 campaigns, and the tips, which were all about these.

"For now" shaped how it was done. The rest of this section is Claude's:

- **The code is deleted, not hidden behind a switch.** Hidden code still has to build, pass its
  tests and fit every later change, which is the work this was meant to save.
- **Nobody loses anything.** A save keeps its quests and campaigns, unseen, and a backup includes
  them. XP, history, accomplishments and names on the Progress grid stay. What a campaign had
  already prepared for today or tomorrow can still be cast. After that it prepares nothing, and one
  that was under way ends there, without the XP for finishing.
  `src/game/kept.test.ts` opens such a save.
- **To bring them back,** start from commit `fe134c1`, the last one with all of it in. Reverting the
  change that took them out works while little has been built on top. Saved quests and campaigns
  come back with the code, because the fields in `src/game/types.ts` are still there. Don't use
  their names for something else.
- **Challenges moved to the bottom of Spells**, and the Quests page went. One section was too
  little for a page.
- **Level 19 is now Book mastery.** Mastery across books and collections was already part of
  that level. It is the thinnest reward on the list, so it is the first place for a new idea.
- **Leveling is a little slower,** because quests gave XP. Doing everything reaches level 20 in 182
  days instead of 164, and two days out of three takes 272 instead of 244. Both are inside the
  targets, so the totals stay the same.
- **Setup is unchanged.** It already covers spells, wards, cantrips, the skill tree and XP. What new players lose is the
  nudge to try things afterwards, mostly preparing a spell for tomorrow.

## Choosing, preparing and editing spells (2026-12-25)

The owner found choosing spells unintuitive everywhere. A spell vanished from
the list when it was picked, tapping one in the Spellbook opened its edit form,
and planning tomorrow hid behind a button at the bottom of Today.

- One list is used wherever spells are chosen. A row keeps its place and shows a
  tick. Adding something new is a button beside Done, because a text box at the
  top brought up the keyboard over half the screen.
- A tap in the Spellbook shows what can be done with the spell. Editing is one of
  those things, and preparing is a button on the row.
- The Spellbook is split into prepared spells and the rest. The starter books are
  on the skill tree, because they are not the player's until added. They show one
  branch at a time, since a list of every suggestion was too long to scan.
- Today and Tomorrow are two sides of one screen, laid out the same way.
- Swapping happens in one step, so backing out never leaves a slot empty.
- *Proposed 2026-12-26, not confirmed by the owner:* moving a spell to a full day asks
  which one it should replace. It used to leave Today, go back to the Spellbook and
  become due that day without saying so, which looked like it had vanished.
- The owner then asked for swapping to be easy. It was a small button at the bottom
  of a prepared spell's sheet and is now near the top, today and tomorrow alike. The
  new spell takes the old one's place in the list.
- *Changed the same day: see Progress is in one place.* Everything about spells is in the Spellbook, including mastery, records and
  challenges. Character has the character, with settings and saves beside it.
- The edit form shows the name, how often and how much. The rest is under More
  options, which starts open when any of it is filled in.
- Cantrips are one list with an on/off switch on each. On means it is on Today. The
  owner found every button label tried here confusing (Remove, Stop using, Stop), so
  the state is shown instead of an action. A row never moves when it is switched. At
  the limit, turning one on asks which one to turn off. Removing one is rare, so it
  is inside the cantrip.
- A cantrip learned from a spell stays a cantrip while it is off. Turning it back
  into a spell is inside it too.
- A spell or cantrip has a second line only when it adds something to the name.
  "Teeth flossed" under "Floss" said nothing new.

`status: proposed`: the Spellbook's second group is called Known, after the owner
floated the word for spells that aren't prepared. It is on the preview to try.
Cantrips avoid the word, so it has one meaning.

## Nothing repeats, and missed days don't count (2026-12-25)

*Partly reopened, on trial: see Repeats, as a small option, below.*

The owner dropped repeat schedules. Setting one up is work, nobody can
anticipate their weeks, and not doing a repeating spell feels bad. You plan every
day anyway, so you add what you want to do today or tomorrow. The goal is to
accomplish what you want that day, "not fall off a daily thing and see a bunch of
zeros". Not doing things shouldn't matter, and maybe not even be shown.

This replaces the specification's recurrence, the ritual's schedule, and the 80%
completion rate for mastery.

Judgement calls made while building it:

- Casting never retires a spell. Without repeats the app can't tell a habit from
  a one-off, so a spell stays until the player archives it, from its own sheet.
- The spells prepared most recently come first in the picker, so a habit is still
  quick to choose again.
- Casting meets a due date and clears it. Undoing the cast puts it back.
- A ritual is now any spell with a checklist.
- Mastery needs 30 days since the first time and 20 completions, with no rate. A
  rate would count the days it wasn't done.
- History shows what was done, without a "how many of how many" and without zeros.
- Any spell except a multi-day one can become a cantrip. It is there every
  day, like the others.
- The owner then asked for cantrips to lose their weekday picker too. A cantrip
  you know is on Today every day.
- The owner then had weekly planning removed. Level 13 offers no ability until the
  owner chooses one. Spells pencilled in for later days are dropped from a save;
  they stay in the Spellbook.
- An earlier save keeps its spells and everything done. Its repeats and missed
  days are removed, and one-offs already finished are archived. A build from
  before this change can't open a save written after it, so going back needs a
  conversion rather than a plain revert.

### Repeats, as a small option (2026-12-26)

`status: proposed`. On trial on the preview site, with no log entry until the owner settles it.

With a menu on each spell, the owner thought "maybe we should have the ability to just set up
repetition in there", for "daily walks and not have to re-add it every day", without making it
"a super prominent part of the interface". People who like choosing each day carry on as they
were. The owner wants to compare the two ways. That needs usage counts, which don't exist yet.

Judgement calls made while building it:

- It is only in a spell's menu, folded. Setup, hints and the pickers never mention it.
- All it does is prepare the spell, or ward, on its weekdays. One not done goes away with
  its day. There are still no missed days, streaks or zeros.
- It counts from tomorrow, so setting it never changes a day already under way.
- Tomorrow is filled as today begins, so what is there can be seen while preparing. Each
  date is filled once, so a spell taken off stays off. Nothing is filled in for missed days.
- **Skip today** or **Skip tomorrow** takes it off one day and leaves the repeat alone.
- It only takes free slots, and never the place of something picked. With no room it is left
  out that day.
- A repeat still to do counts towards finishing the day, like anything prepared. The slot says
  Repeats, and skipping it can finish the day. Leaving repeats out of the count would have made
  them pay more than choosing.
- It gives no XP for preparing for tomorrow, since the player didn't. Preparing anything else
  as well still does. That is 2 XP a day at most.
- Moving up a tier moves the repeat to the harder spell. Otherwise both would turn up.

## Bringing spells to the next day

`status: proposed` on 2026-12-25. It is on the preview site for the owner to judge,
and has no log entry until they settle it.

The owner asked for an easy way to carry spells over to the next day. The rest are
judgement calls made while building it:

- Nothing carries over by itself. That would be a repeat schedule again, so it is a
  button each time, on Tomorrow and on a Today with nothing prepared.
- The owner then suggested "same as yesterday" for a day started with nothing planned,
  so the buttons use those words.
- One tap fills the slots and opens the list with those spells ticked, because
  unticking one is quicker than ticking five.
- With fewer free slots than spells, nothing is ticked and the button says Choose.
  Filling the slots in order would be the app deciding what matters.
- Cast and uncast spells come over alike, in the day's order. Before, the picker put
  only the uncast ones first, which quietly made a list of what wasn't done.
- Only today and yesterday are named. Anything earlier is "last time", so a gap is
  never pointed out.
- When to do it comes along. The day's tier doesn't, since that was a choice for one
  day, and a checklist starts fresh.

## Rest days, and room to spare (2026-12-26)

The owner said to "normalize the fact that you don't have to fill all of the spell slots",
and "if you want to add nothing and just have a rest day, that should be a thing that you're
allowed to do too". How it works is `status: proposed`:

- **An empty slot is only drawn on an empty day.** Once something is prepared, a plain
  "Prepare another" button replaces it, so one spell looks like a whole day. The Prepare
  sheet lost its row of bars, which read as progress towards full, and says "Fewer is fine"
  and "Stop here, or add up to 2 more".
- **A rest day is chosen, for tomorrow or today.** The button is under everything else and
  goes away once everything prepared today is done, when there is nothing to rest from.
- **It lists nothing that wasn't done.** What was prepared is set aside in the save, not
  shown. Undoing the rest brings it back, so there is no need to ask "are you sure?".
- **Casting is still allowed**, and doesn't end the rest. Cantrips and side quests are folded
  away, and offers of a stronger spell wait for another day.
- **Choosing one for tomorrow is planning**, so it gives the same 2 XP as preparing, once a
  day between them. Resting today gives nothing.
- **It is never a finished day.** Otherwise doing one of three and resting would pay the bonus
  for finishing. Nor does it affect one: every third finished day counts the same with rest
  days between. A day finished before the rest keeps its bonus.
- **The Progress grid marks it** in a row of its own and tints the whole day, so a rest is
  something you did and not a gap. The row only appears once there has been one.
- **It skips repeats without stopping them.** A spell set to repeat is set aside with
  the others and carries on at its next day. Repeats still give no XP for preparing.
- **"Same as yesterday" looks past it**, to the last day that had a plan.

## Walking and reading are plain spells (2026-12-25)

The owner didn't want the "minutes walked" complication. Walk was built in with
nine lengths, while a spell of your own has no plain way to set a duration. The
length now goes in the name: the starter spell is "Walk 10 minutes".

Judgement calls made while building it:

- Read had the same thing in pages, so it is now "Read 10 pages". The owner spoke
  only about walking.
- A Read or Walk already in a save takes the target chosen for it into its name.
  What was done keeps its target, so its records stay.
- No spell has built-in difficulty targets, so nothing is suggested at level 3. A
  harder tier is still suggested for custom ladders, which any spell can now have.
- New walks and reading add no minutes or pages to Personal records. They still
  count as days done.

## Nothing is logged without being prepared (2026-12-25)

Today had an "Also done" field for logging something you hadn't prepared. The
owner called it a pitfall in the process: "The point is spells not add anything".
If anything can be logged after the fact, preparing can be skipped, and preparing
is the point of the app. So the field is gone. Something unplanned is prepared for
today and cast like any other spell.

Judgement calls made while building it:

- What was already logged stays in the history and keeps its XP, so no level
  changes. That is why saves still have `extras` and `XP.extra` still exists.
- With every slot filled there is no room for something unplanned, short of
  swapping a spell out. That was left as it is.

## Starter spells have tiers you earn (2026-12-25)

The owner asked for a fuller way to learn spells: doing one enough should give
access to a harder version, as walking 10 minutes grows into walking 20. Not every
spell has an obvious next step, and that is fine. The owner picked "Build tiers
first" from a draft plan. Books to earn, and a market that might use gold, are
still ideas and are not built.

- A tier is a spell of its own with the amount in its name, so there is still
  nothing to set or track on a spell.
- Tier 2 takes 5 days of tier 1, and tier 3 takes 10 days of tier 2. The days don't
  have to be in a row, and skipped ones cost nothing.
- A higher tier counts as practice for the ones below it, so moving up never slows
  mastery.
- *Changed on 2026-12-26: see XP by tier.* Every tier costs one slot and gives the same XP. More for harder ones would make
  the easy version feel like the wrong choice on a tired day.
- You keep both spells. An earned tier waits on the skill tree until it is added.
- Anyone can still write a harder spell of their own without earning it.

Judgement calls made while building it:

- What it takes is one `needs` field on each catalog entry, read in one place in
  `src/game/tiers.ts`, because the owner is thinking about other prerequisites.
- The count towards a tier appears after the first day done, so nothing shows a zero.
- Undoing the cast that earned a tier takes it back that day. After that it stays.
- What was done before this counts. A walk already named "Walk 20 minutes" becomes
  the tier 2 spell.
- The offer is a line on Today that opens to the rest, and is made once.
- The owner then asked to be prompted to move up, not just told. Saying yes adds the harder
  spell and prepares it for tomorrow, in place of the easier one if that was there. It
  never goes over tomorrow's slots, and the card says beforehand where the spell will go.
  "Not yet" costs nothing, and the spell stays open on the tree.
- A harder spell that was taken out of the Spellbook isn't offered again.
- Custom ladders at level 8 are unchanged. The owner asked if "ladders" was outdated, so
  the app now calls them custom tiers. The saved id is still `ladders`.

## Gold buys books (2026-12-25)

Reversed the same day: skill points open books now. See "Skill points open books".

The owner wanted the Library to be a kind of marketplace, where spells are bought
with gold you've earned or simply opted into, some of them needing a level or
progress in the spell before. Of three ways to do it, the owner chose "Gold buys
books": 1 gold for each spell cast, books at 15 or 30 gold, and some also needing
level 5. Harder tiers stay free once earned.

- Every spell cast counts, including the player's own, so someone who never uses
  the starter books can still open new ones.
- Paying for a tier would mean paying to walk further after already earning it.
- Opting in without gold was simpler, but gave nothing to look forward to.
- Cantrips give no gold. Up to five a day would outpace the spells.

Judgement calls made while building it:

- Gold is worked out from the history, so spells cast before it existed count and
  undoing a cast takes its gold back. Undoing one after spending leaves a debt that
  the next cast repays. The book stays.
- Gold and the books to buy are only on the skill tree, so Today stays about the day.
- A closed book can be opened to see its spells before paying.
- Some specialization spells are also in a book. Specialization is unchanged and
  still offers them free from level 12.
- Gold is never sold for real money, like slots and XP.

## Accessible, and at home on a phone (2026-12-25)

The app is held to WCAG 2.2 level AA, with Apple's and Google's guidance on size,
contrast and behaviour where it suits a web app on the home screen. It keeps its own
look, and stays dark only.

- Everything that opens over the page is the browser's own `<dialog>` (`src/ui/Modal.tsx`).
  That is what lets Android's Back and Escape close the one on top, keeps focus out of
  the page behind, and puts it back afterwards. A hand-made overlay did none of these.
- Every bottom sheet has a Close button. A tap outside isn't something a screen reader
  user can find.
- The bar at the bottom is plain navigation, not a tab list. A tab list hides the page's
  main area from screen readers and promises arrow keys.
- The installed app turns with the phone. Someone whose phone is mounted sideways can't
  turn it back.
- Anything tapped is at least 44px, and 48px where there is room. A whole row can be
  tapped, not only its words.
- Every screen works at double text size on a 320px wide phone. Sizes are in rem, long
  spell names wrap instead of being cut off, and the verify script checks both rules.
- The outline of anything you tick, type in or fill has at least 3 to 1 contrast, using
  one colour (`--edge`). Fainter lines are only for things that are clear without them.
- `npm run verify` scans every screen with axe. A scan finds only some problems, so
  trying the app with a screen reader on real phones is still to do before release.

## A skill tree replaces the Library (2026-12-25)

The owner asked for a skill tree and progression. Tiers, books, gold and levels all
worked, but nothing showed them together. The owner was shown a drawing and a plan
and chose "Build it, stop at tier 3".

- The page in Spellbook was called "Tree". The owner said that is "not a good enough label
  for that tab", so it is "Skill tree", the name the owner already used for it.
- The four branches are the four starter books, shown one at a time so the tree fits
  a phone. Each spell grows left to right into its harder tiers. One with no harder
  version stands alone.
- Each book to buy sits on a branch and its spells start at tier 2.
- Every tier is shown, not just the next one, because seeing where a spell leads is
  the point of the tree.
- Nothing on it closes over time or counts missed days.
- A spell in the Spellbook is marked with an open book. It was a check, which the owner
  found too close to the mark for a spell you have done.
- A spell can be unprepared or taken out of the Spellbook from the tree. Taking it out
  archives it, and adding it again brings back the same spell with its history.
- Branches are told apart by name, not color. Each had a color for a day, on the tree, in
  the Spellbook list and on Today. The owner found it "a little busy" and chose purple
  everywhere for now. The colors are kept as an idea in `docs/ideas.md`.
- Tier 4 spells at level 13 were drafted and left out for now. Level 13 still has no
  ability.

Judgement calls made while building it:

- The tree is worked out in `src/game/tree.ts` from the catalog, tiers and market.
  Nothing about it is stored, so saves are unchanged.
- Which branch each book sits on is a draft, like the books themselves.
- The player's own spells and cantrips are not on it. Specialization spells are
  listed under it, because they come from an interest and not from a branch.

## Skill points open books (2026-12-25)

Once the skill tree was chosen, the owner suggested skill points to use on it. Asked
whether they should replace gold or sit beside it, the owner chose to replace it for
now. Two currencies doing the same job would be more to follow.

- Each level gained gives one point, and levels gained before this count.
- Practice still opens the next tier for free. Points come slower than gold did, so
  tiers that cost points would hold people back.
- Books bought with gold stay open and cost no points.

Judgement calls made while building it:

- Every book costs 1 point. Making and Fellowship still need level 5. Points are hidden
  once every book is open, because there is nothing left to spend them on.
- Undoing a cast can take a level back. Points stop at zero and the book stays open.
- Gold is off the screens. What it would take to bring it back is still in the save:
  every cast, and the gold paid for each book.
- Gold for colours and themes is an idea in `docs/ideas.md`. It is not built.

## Weight lifting is its own branch (2026-12-25)

The owner expects more than four branches and asked for weight lifting, in Vitality or
on its own. Shown a draft of eight branches, the owner chose "Strength on its own"
first. The other three are ideas in `docs/ideas.md`.

- Lifting has clear steps, and adding them to Vitality would make that branch long.
- The steps take someone from nothing to a first real workout: "Do a beginner workout",
  then a full-body one with light weights, then "Do a lifting workout". After that the
  app doesn't say what is in it. The owner's words were "a 0 to 1", and that a set time
  such as 30 minutes is arbitrary, so nothing here progresses by minutes.
- Each spell is one session, with no weight or reps in the name to keep track of. Lifts
  start with no weight or a light one, and most can be done at home.
- Days towards a tier never have to be in a row, so rest days cost nothing.
- Go to the gym moved here from Vitality. It keeps its id, so nothing changes for
  anyone who has it.

Judgement calls made while building it:

- The spells and the book Iron are drafts.
- Two spells were renamed for this. A saved copy follows the new name and keeps its
  progress, unless the player had renamed it.
- The branch buttons use two rows once there are more than four, so eight fit on a
  narrow phone.
- The first-run list offers the beginner workout but not the single lifts, which would
  make it longer without showing anything new.

## Fuller skill trees (2026-12-26)

The owner said "We need to fill in the skill trees more", which ended the wait on "a whole
exercise we can defer". Three choices were put to them on cards:

- **New branches: Calm, Craft and Ledger.** Meditation, making things, and money and
  paperwork each get a home. Journaling moved to Calm. The instrument, side projects and the
  book Making moved to Craft, and bills to Ledger.
- **A harder spell opens with practice, or when you say you can already do it.** A runner
  shouldn't have to do the 1 minute runs first.
- **"Build it, then adjust."** So the spells and books are drafts for the owner to change once
  they have seen them on the tree.

`status: proposed` for the rest, which are judgement calls:

- **Two books a branch.** Skill points ran out of things to open at level 8. Eighteen books last
  until level 19, with more to choose from than there are points until then. The first book of a
  branch starts at tier 2, and the later one at tier 3 from level 8, 11, 14 or 17. Level 17 had
  only its rank before.
- **Running follows Couch to 5K.** The owner found 20 minutes too high to start. The
  [NHS plan](https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/couch-to-5k-running-plan)
  has its first 20 minute run after 14 easier ones, and here it opens after 15 days.
- **Cleaning takes its kinds of task from cleaning routines**, in our own words and without a
  schedule, since nothing here expects a certain day.
- **The second step has to be something people could do on ten days.** Clearing out a room took
  ten closets, so it moved to the book Spring Clean. For the same reason having a friend over
  still leads nowhere.
- **Many spells have no next step**, which the owner said is fine.
- **Saying you're ready opens every step below it too, and adds the spell.** It pays what climbing
  there would have: 10 XP for the first days, then 12, then 15. Otherwise saying so would be the
  fastest way to level. The balance check tries it.
- **Setup still offers the same 17 spells.** All 54 would be a long list for a first day.
- **Preparing a spell shows the tree one branch at a time**, closed, because the owner finds one
  big list unwieldy.
- "Sketch for 15 minutes" left the tree for the drawing steps. It is still in the Creativity
  specialization, and anyone who has it keeps it.

## Progress is in one place (2026-12-25)

Mastery, records and challenges had a Progress section in the Spellbook, while history,
accomplishments and the level record were on Character. The owner wasn't sure progress
belonged in the Spellbook and said "Feels like we have that in two places". Asked
whether to move it all to Character, the owner said yes. The Spellbook is now only for
choosing and preparing spells.

Judgement calls made while building it:

- Progress is a page of its own on Character, between Character and Settings. On one
  page with the level, abilities and signature spell it would be a very long scroll.
- Nothing is listed twice. With Personal records on, each spell's mastery is a line in
  its record instead of a second list. The Archmage record leaves out totals, dates and
  activities that are already on the page.
- *Changed on 2026-12-26: see Each section has one job.* A waiting mastery review comes first on Progress. It is counted on the Progress
  button, and the Character tab shows the same dot a new ability does. It still never
  pops up.

## A grid of what was done (2026-12-26)

The owner wanted progress to be more prominent, meaning "tracking
consistency the data part". Shown a calendar, totals and a strip for Today, the owner
sent a picture of a tracker instead and said "Try something like this for progress". It
is on Character's Progress page, in place of the History list. After using it, the owner
said it looks good.

It has a row for each thing done, a column for each day, and a square where they meet.

- It holds only what was done. Empty days are plain background, with no counts, rates or
  weekly targets, because missed days don't count (see "Nothing repeats"). The gaps can
  still be seen, which a strip of only practiced days would have avoided.
- Something with nothing in the weeks shown has no row, so one-off spells drop away.
- Each row is under its branch's name. The squares are all one color, now gold: they first had branch
  colors, and the owner then said "I might take back the multi color skill trees
  everywhere it's a little busy". Spells with
  no branch are under "Other spells". Side quests share one row, since each is only done once.
- It opens on today and scrolls back 12 weeks, with a button for more.
- The totals for the last 7 and 30 days went with the History list. The lifetime total
  stays, and the XP log lists each day.

## Typed text is never dropped by the main button (2026-12-26)

`status: proposed`. Found by going through the app as someone in a hurry: they typed a new
spell, tapped the big Done button instead of the small "Add" row, and the spell was gone
without a word. Setup's "Skip for now" did the same.

- Done, and Next in setup, now add what was typed, as the "Add" row would.
- The same box also searches the list. Text that matches something already listed adds
  nothing, because it may only have been a search.
- "Back to list", the Close button and a tap outside still leave without adding.

## Wards are spells you hold (2026-12-26)

The owner asked whether to allow "not spells", such as no alcohol and no sugar. A first
answer had them use no slot, because they take willpower and not time. The owner didn't
think time is the main currency, and said wards should be in the spell slot system and
look different, which "helps visually represent that they're nots".

`status: proposed` for the rest, which are judgement calls made while building it:

- A ward is an ordinary spell with a flag, so slots, swapping, carrying over and the
  Spellbook all treat it the same. It gives the same XP as a spell.
- The shield sets it apart, not a color.
- It holds all day, so it can also be marked the next day. Today shows yesterday's
  unmarked wards above the day's spells, for that one day only. The close button puts
  one away. The XP counts for the day it was held.
- A ward that wasn't marked leaves nothing behind: no broken mark, no question about it
  later and no count.
- It can't be concentrated on and has no due date, checklist or tiers. Those are for
  something you do. Changing a spell into a ward clears them.
- Wards don't become cantrips yet. The days held are kept, so they could later.
- Setup doesn't mention wards, to keep the first screens about one idea.

### Wards are on the skill tree (2026-12-26)

The first version only had wards the player wrote. The owner said "Wards should work like
spells. Either in a tree or they should have their own tree."

`status: proposed` for the rest, which are judgement calls made while building it:

- They have a branch of their own beside the others. Most wards don't belong to one of
  the other branches, and this keeps the "nots" together.
- The rules are the same as for spells: 5 days held earns tier 2, 10 days of that earns
  tier 3, and a skill point opens the book Quiet. The days never have to be in a row.
- A harder ward rules out more, or holds in a harder place. It never lasts longer, which
  would be a streak. "No sugar" has no harder version, and none limits how much someone eats.
- The branch and the book are drafts, in `src/game/catalog.ts` and `market.ts`, kept small
  because the details of skills and progression are deferred.
- A ward the player wrote joins the one on the tree with the same name, so its days count
  there. Everything else they wrote stays as it is.
- On the tree wards are shields, the same as on Today.

## The first tab is called Focus (2026-12-26)

The owner asked to change the Today tab to Focus. The tab holds both Today and Tomorrow, so
its old name was also the name of one of its own pages.

- Only the tab changed. Its sub-tabs are still Today and Tomorrow, and "today" still means
  the day everywhere else.
- Text that sends someone to the tab says Focus, such as "Go to Focus" at the end of setup
  and "3 of 5 on Focus" for cantrips.
- Leaving concentration still says "Back to Today". "Back to Focus" there would read as
  going back to concentrating. Concentration keeps its own name for the same reason.
- The code still calls the tab `today`, because `focus` there already means keyboard focus
  and the spell being concentrated on.
- Notes on this page from before this change call the tab Today.

## Every section starts with its sub-tabs (2026-12-26)

The owner pointed out that the three sections work a little
differently: Today and Character had sub-tabs with no title, Spellbook had a title above
its sub-tabs, and Character's first sub-tab was also called Character.
Shown pictures of tabs first and title first, the owner chose tabs first.

- The sub-tabs come first in every section, in the same place, from one component,
  `SubTabs`. There is no visible title, because the bottom bar already names the section.
  The other way round, a title above the sub-tabs everywhere, costs 60 pixels on Today
  and Character.
- The space under the sub-tabs is the same on every page, except above the level card,
  which needs room for its frame.
- Character's first sub-tab is Profile.
- A section always opens on its first sub-tab. Spellbook used to remember the last one
  and the others didn't.
- The skill points moved from beside the Spellbook title to the Tree's first line.
- `status: proposed`: the sub-tabs are equal widths, not sized by their text. The owner asked
  which is best practice. For two or three short labels, equal widths give each the same
  size to tap, and nothing shifts when a count appears. The Kind and Frame buttons match.
  Very large text can still make one wider, or move one to a second row, so no word is cut off.

## Four confusing spots (2026-12-26)

Simulated users stumbled on these. Asked whether to fix all four or some, the owner said yes.

- Today says to tap a spell to cast it, until the first one is ever cast. Setup explains
  it too, but setup can be skipped. With only wards it says how to mark one held.
- A spell moved past tomorrow has no screen until its day comes, so the Spellbook shows
  the day. Its sheet can also unprepare it.
- Once everything today is cast there is nothing to swap, so Prepare in the Spellbook is
  for tomorrow, and the note beside **Prepared** says so.
- The tree says "10 days of tier 2" instead of "After 10 days", which sounded like waiting.
  "Do it on 10 days" was suggested first, but under a locked spell it seems to mean that
  spell, not the one before it.

## A refresh keeps your place (2026-12-26)

The owner said refreshing "doesn't reliably react": it landed partway down, or jumped
from another section to Today. Two things caused it. The section was only held in memory,
so every refresh went back to Today, and the browser then put the old section's scroll
position back on Today.

- A refresh stays on the same section and sub-tab, and starts at the top. The place is in
  `src/place.ts`, stored for that visit only.
- Opening the app any other way still starts on Today, and tapping a section still opens
  its first sub-tab.
- A refresh also shows the newest version. The saved copy opens at once, so the app works
  offline, and the new one used to appear only on the refresh after that. Now it loads as
  soon as it arrives, unless someone has already tapped or typed. Then it waits for the
  next refresh, because loading it could lose what they were typing.
- Pulling down refreshes, as in other Android apps. A rule meant to stop it was set where
  Chrome 140 and later ignore it, so it worked by accident. It stays off while a pop-up is
  open, for the same reason as above.

## Something lives under the page (2026-12-26)

The owner asked for "a fun little interaction for if you try to scroll too far down".
What it is, below, is `status: proposed`.

- Pulling up past the end of a page lifts it, and a sleeping creature peeks out from
  behind the tab bar. A longer pull wakes it. Letting go sends it back, and the next pull
  finds a different one: a dragon, a cat in a wizard's hat, or a chest with teeth.
- It gives no XP, isn't counted anywhere and has no words, so there is nothing to miss
  and no joke to wear out.
- The first 24 pixels past the end do nothing, because ordinary scrolling often goes that
  far. Only a finger still on the screen counts, not a flick, a mouse wheel or a key.
- It works on pages too short to scroll, since Today often is.
- It stays away from pop-ups and setup, when zoomed in, and with Reduce motion on. Screen
  readers never hear of it.
- Android stretches a page at its end. That is switched off while a finger is going up, so
  the two effects don't add together. A finger going down is left alone, so pulling down
  from the top still refreshes.

## One word for practice, and Collections (2026-12-26)

`status: proposed`. Chosen by an agent, not the owner, because both are easy to change.

- Practice was counted in "practice points", "times" and "days", which all meant dates a
  spell was done on. It is "days" everywhere now, as on the skill tree.
- The groups a player makes at level 16 were "Your spellbooks", the same word as the
  Spellbook tab. They are "Collections". Groups already made are kept.

## Accessibility, security and privacy are checked on every change (2026-12-26)

The owner asked for all three to be checked on our work. Scripts do what they can on
each pull request, and `docs/CHECKS.md` lists what a person has to look at.

`status: proposed` for the rest, which are judgement calls made while building it:

- The published page has a content policy that lets it load from and talk to its own
  address only. "Everything is saved on this device and nowhere else" is now held to by
  the browser, not only by us. Accounts or usage counts will have to add their address
  in `vite.config.ts`.
- A backup is checked field by field before it replaces anything. One wrong field used
  to get in and could stop a screen from opening. The save already on the device is
  still repaired where possible and never turned away for this.
- **Erase everything** also removes the copies kept in case something went wrong. A save
  set aside by the Debug buttons stays, because Settings shows it and offers it back.
- When a button goes away after being pressed, focus moves to what was around it. Before,
  a screen reader lost its place in more than a dozen spots.
- Packages with serious known problems fail the check. Milder ones in the build tools
  don't, because they never reach the app and often have no fix yet.
- The checks don't block merging. That is a setting on GitHub for the owner to turn on.

## Sharing a win as a picture (2026-12-26)

The owner said "We should also enable social sharing", for "a streak or something, like
you go to bed on time every day". Everything below is `status: proposed`.

- **It is a picture, sent through the phone's own share menu.** That reaches every app
  someone has, with no account or button for each one. Where there is no share menu, the
  picture can be saved. It is drawn on the device and the app itself sends nothing.
- **It counts days, not a streak.** The app has no streaks (see Nothing repeats). The
  picture has one gold star for each day, evenly spaced, so it can't show a gap. The offer
  starts at 3 days.
- **Two wins for now:** the days a spell, ward or cantrip was done on, and a new level.
- **It is offered where the win already shows:** in the spell's own sheet, and under
  Continue after a level up. Nothing asks people to share, and sharing gives no XP, so
  nobody is nudged into making something private public.
- **The name can be changed or cleared.** A spell can say a lot about someone. The picture
  is shown first, and the file name never holds the spell's name.
- **No link to the app yet.** The site is still a preview. Whether to add one is a choice
  for launch.
- **The crest is copied line by line from the page.** Turning it into an image first would
  be shorter, but the page would have to allow image addresses made up on the spot, which
  the planned content policy blocks.

## Checking the balance (2026-12-26)

The owner asked for a check that "the structure of the skill system, the incentives, the
values, and everything is all being balanced, and we're not leaving things behind like we
did with cantrips". It is in `src/game/balance/`, and the app never loads it.

- It plays the real game, a day at a time, through the same rules the app uses. A change
  to XP, levels or bonuses counts here without copying any numbers.
- `npm test` fails only on clear breaks: a catalog that contradicts itself, level 20 far
  from the agreed 6 and 9 months, an ability or specialization that does nothing or points
  to something removed, casting more that gives less, a small finished plan
  that pays no more than part of a big one, or a trick that pays better than ordinary days.
- `npm run balance` prints the rest, worst first. A thin branch or an empty level isn't a
  failure, because the skills are still a draft.
- `.github/workflows/balance.yml` runs both on every pull request, with the report on the
  run's summary page.
- Tricks waiting for a decision go in `WAITING`. The test fails if one there stops working,
  so the list can't go stale. The first three were closed the same day: see Level rewards.
- The table of which rules reach which kinds of thing is what would have shown that
  cantrips were left behind. A new kind of thing needs a row there, and a new way to earn
  XP needs a player who uses it and a try at farming it in `tricks`. Nothing can add those
  by itself.
- The 160 to 200 and 240 to 300 days it allows, and what counts as thin, are
  `status: proposed`.

## Hold to cast (2026-12-26)

The owner said "I could definitely see a click, like a tap and hold", so that "you have to
like tap and hold the to cast the spell". Then: a cantrip "you can just tap", and "Tap and
hold versus just tap should probably be a setting". This is a trial, `status: proposed`.

- **Spells and wards are held, everything else is tapped.** The orb or shield fills for just
  under half a second, then casts. Letting go early, sliding away or scrolling cancels it
  with nothing said. A tap still undoes. A cantrip gives a small flash on a tap.
- **Under half a second on purpose.** Half a second is when a phone starts its own long
  press, which selects text or opens a menu.
- **A tap teaches it.** The spell's second line says "Hold to cast" for a moment, in the
  same space. After two, Today offers a tap instead, because some people can't hold.
- **Nobody using a keyboard or screen reader has to hold.** One normal press casts. A screen
  reader is told apart by presses with no size or no click count, which can miss one. The
  offer and the switch are the way out.
- **On to start with, with a switch.** To end the trial, set `holdToCast` to false in
  `initialState`, or take out `src/ui/useHold.ts`. Saves made during the trial keep `true`,
  so those need changing too.
- **Not held:** the Cast button while concentrating, which already says what it does, and a
  spell with a total, which asks how much was done before it casts.
- **With reduced motion** the orb lights up at once and doesn't grow, and there is no flash.

## A small buzz for what you finish (2026-12-26)

The owner asked "Can we add a haptic feedback?" Which moments get one, and how strong, is
`status: proposed`.

- **Three buzzes.** One tap of 40 to 50 ms for a spell, a ward held, a cantrip or a side quest.
  Two for the last prepared spell of the day. A longer run for claiming a level.
- **Everything else is silent.** Preparing, undoing, a level that waits, and anything not
  done. A buzz for those would be a nudge or a scolding.
- **It is never the only sign.** Everything it marks also shows on the screen, so nobody
  misses out with it off or without a phone that has it.
- **It starts on, with a switch.** Turning the switch on gives one buzz, to show what it
  feels like. Reduce motion doesn't turn it off, because that is about what you see.
- **Android only, mostly.** Chrome, Edge and Samsung Internet can do it there. No browser on
  an iPhone can, and Firefox took it out. Browsers on computers accept the call and do
  nothing, so the switch also needs a screen that is mainly used by touch.

- **Nothing under 40 ms.** The first version used 20 ms and the owner felt nothing on a
  phone, though the browser had accepted every call. The likely causes are a buzz too short
  for the motor and the phone's own settings, which a web page can't read.
- **Test vibration** in Settings gives a short buzz and then a long one. Android treats a
  vibration of up to a second with no stated purpose as touch feedback
  ([source](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/master/core/java/android/os/VibrationEffect.java)),
  which has its own setting. So feeling only the long one should mean touch feedback is off.

`src/game/moments.ts` decides what counts, and `src/ui/vibrate.ts` holds the lengths.

## Sounds, off until someone turns them on (2026-12-26)

The owner asked "Should we also consider sound?", then "Also, we should do a setting for
our sounds." After a first draft: "we need to do a pass at what the actual sounds are."
The owner then listened to two or three made for each moment and picked one of each. The
rest is `status: proposed`.

| Moment | Picked | What it is | Not picked |
| --- | --- | --- | --- |
| Cast a spell | Orb | A glass orb filling up | Spark, Harp |
| Holding to cast | Gather | Air being drawn in, with no note | Rise, silent |
| Cast a cantrip | Glint | Light catching on glass, and very quiet | Drop, Tick, silent |
| Hold a ward | Dome | A barrier closing, then holding | Shield, Gate |
| Finish the day | Last light | One evening bell, with sparks drifting off it | Long rest, Full circle |
| Level up | Surge | Power building, then breaking open | Fanfare, Ascent |

- **Off to start.** A web app plays at the media volume, so on Android a chime could go off
  in a meeting with the ringer silenced. Vibration does the everyday job.
- **The same moments as the buzz, plus the hold.** A side quest sounds like a spell. The
  breath while holding fades as soon as the hold ends, so letting go early leaves nothing.
- **Never for anything else.** Undoing, preparing, a waiting level and anything not done stay
  silent, and a sound is never the only sign of something.
- **Made in the browser, not recorded.** Each is a few layers in `src/ui/sound.ts`, all in D
  so any two that overlap fit together. There are no files to download or license, and they work offline.
- **It shouldn't interrupt music.** On an iPhone the page asks for the "ambient" kind of audio,
  which mixes with other apps and follows the silent switch. An iPhone without that request
  treats Web Audio the same way. Chrome's notes on audio focus list players and videos as what
  can pause other apps, not Web Audio. Neither has been tried on a real phone yet.

## Reminders come before accounts (2026-12-26)

*Changed 2026-12-28: both wait until the app is in the stores. See The path to the app
stores. Changed again 2026-12-30: reminders come now. See Reminders.*

The owner asked for reminders people can set themselves, then chose to build them before
user accounts. Nothing is built yet: they wait for the app's own address and the usage
counter, whose Cloudflare setup they can share.

- **They need a server, not accounts.** Neither Android nor iPhone lets a web app send a
  reminder while it is closed, so something has to send it. That only takes the phone's
  delivery address and a time.
- **They wait for the address.** Permission to send notifications belongs to a web address,
  so anyone who allowed them on the preview would have to do it again.

The rest is `status: proposed`:

- Off unless someone sets one. The phone asks for permission only then.
- Nothing is sent for a spell already cast or a day of rest, and nothing about missed days.
  They stop after three days without opening the app.
- Spell names never go to the server. They show on the lock screen unless turned off.
- No quiet hours at first, because every reminder is at a time the person picked.
- No calendar export, because a calendar would still go off after the spell is cast.

## Level rewards (2026-12-26)

The balance check found three ways to farm XP, and level rewards that were empty, late or
overtaken by other changes. From a table of all 20 levels, the owner chose "Fix them and
change the rewards". The numbers are Claude's from that table.

- **Finishing takes five days.** A multi-day spell or a campaign gives its 20 XP only after
  casting for it on five different days, and a day pays for one finish. A one-page book gave
  30 XP for one cast, and a campaign marked done by hand gave 20 for nothing. Short ones
  can still be finished and are still recorded.
- **Custom tiers pay as they are practiced.** Tier 2 gives more after 5 days of the spell and
  tier 3 after 15, as on the skill tree. Any tier can still be chosen.
- **Combinations moved to level 9 and Legendary challenges to 13.** Both levels were empty,
  and a challenge of 50 to 100 days came too late to finish before level 20.
- **Level 14 gives a sixth slot.** The last one was at level 10. The totals from level 15 went
  up, so doing everything still takes about 178 days. Someone who reached a level keeps it.
- **The first cantrip learned from a mastered spell has its own place.** Anyone can write a
  cantrip now, so learning one gave nothing extra. Only one does, or they would add up to
  more XP than spells.
- **Strength counts towards Fitness**, with no alcohol and no sugar. No social media and no
  news count towards Knowledge. The other wards don't fit any interest.
- **Level 17 is left with its rank and a skill point.** It is meant to open a new book, which
  waits for the skills exercise.
- What was already finished or cast keeps the XP it gave.

## A kind word, now and then (2026-12-26)

The owner said a card "could have an occasional message" after a cast: that you're "being
consistent with this one", or just "a random like good job". Then: "it's going to have to be
like a pretty short message". It is on trial, and the rest is `status: proposed`.

- **Most casts say nothing.** Plain praise comes after about one cast in five, at most one
  card a day has a line, and the same line rests for two weeks. A round number of days (10,
  25, 50, then every 50) is always marked, because it doesn't come back.
- **Three words at most.** The line takes the place of the card's details, which keep their
  room, so nothing moves.
- **Only good, true things.** It can say a spell was done 3 or 5 times this week, or that its
  next tier is two days away. It never mentions a gap or a streak to lose.
- **Fine on a bad day.** Players write their own spells, so the same line can land on a chore
  or on something sad. No jokes, and nothing that guesses how it felt.
- **Wards get plain lines only.** A count of days without alcohol would make one slip cost more.
- **It stays put.** The line is saved with the cast, so a refresh doesn't change it. Undo
  removes it, and casting again brings back the same one, so there is nothing to fish for.
- **Heard once.** A screen reader gets it together with the XP.

The lines and rules are in `src/game/cheers.ts`. To take it out, delete that file, its test,
`cheer` on `Item` and in `backup.ts`, and whatever then fails to build. Lines already in saves
are ignored.

## Milestones (2026-12-26)

The owner said "We should have milestones, little announcements, when you pass certain
thresholds of 10, 25, 50, 100, 1,000 tasks completed", then that the numbers were "just an
example" and there could be others "for other things, like days or whatever". It is on trial,
and the rest is `status: proposed`.

- **Spells: 10, 25, 50, 100, 250, 500 and 1,000, then every 1,000.** Wards held count, because
  a ward is a spell. Cantrips and quest tasks don't. A few glasses of water a day would reach
  every number too soon for it to mean anything.
- **Days: 7, 30, 100, 200 and 365, then every 365.** These are days with a spell cast or a ward
  held, in a row or not, so there is nothing to lose. The card says so.
- **It doesn't interrupt.** A small card sits at the end of Today, so nothing moves. While
  that place is off the screen, the card waits at the bottom of the screen instead.
- **It can't be missed.** It stays, through a refresh or a new day, until it is closed.
- **Once each.** Undoing the cast takes a waiting one back. A closed one never returns. If two
  are waiting, the second shows when the first is closed, and only the highest of each kind shows.
- **No XP.** It marks what was done, and isn't a reason to do more.
- **Old saves start quiet.** What was passed before milestones existed isn't announced.
- **Read out with the XP,** so a screen reader hears it once, after the cast.

The numbers and lines are in `src/game/milestones.ts`. The save holds the last one closed of
each kind. To take it out, delete that file, its test and `MilestoneNote.tsx`, then
`milestones` on `GameState`, and whatever then fails to build.

## Each section has one job (2026-12-26)

The owner set this as a rule: "Tasks only get completed on the today tab". Then: "Spellbook
is for management", and "Character is for meta and settings". Minutes later the Today tab
was given a new name, Focus, which is used here.

| Section | What it is for | What stays out |
| --- | --- | --- |
| Focus | Planning today and tomorrow, and doing it. The only place anything is marked done | |
| Spellbook | Managing: writing, editing, choosing, preparing, archiving | Anything that marks something done |
| Character | Meta and settings: level, progress, abilities, how the app behaves | Anything that marks something done, or changes a day |

It holds for whatever is added later. Quests are started and edited in the Spellbook,
and their tasks are ticked on Focus. Ready-made campaigns, if they are built, would work the same way.

Something can still finish by itself because of a cast on Focus, as a challenge does.

What changed to fit, all Claude's calls:

- A campaign's milestone has no **Mark done** any more. It finishes when its spells are cast,
  so a milestone needs at least one spell. Ones already marked done stay done.
- A multi-day spell is finished on Focus: when its total is reached, or later from the ⋯ of
  the prepared spell. The Spellbook says so. The cost is that finishing late means preparing
  it first, and it gives its slot back.
- Settings no longer takes spells off today when the limit is lowered.

Challenges and mastery reviews had moved to Character with the rest of progress a day
earlier (see *Progress is in one place*). Asked whether to move them again, the owner chose
"Move the managing, keep progress":

- Challenges are started and left in the Spellbook. How far each one has
  come stays on Progress.
- Mastery reviews are answered at the top of Spells. The dot and the count moved with them,
  so a dot on Character now only means a new ability. Progress towards mastery stays on
  Character.

## The Spellbook has three pages (2026-12-26)

*Two pages since 2026-12-28, Spells and Skill tree: see Quests and campaigns are out for now.*

The owner asked to rethink the Spellbook, "especially with the addition of quests and
campaigns". By level 20 the Spells page was more than three screens long, with challenges,
campaigns, combinations and collections at the very bottom, because each new kind of thing
had been added under the last. From three layouts drawn on day one and at level 20, the
owner picked "A. Spells, Quests, Skill tree".

A new kind of thing has a home by one question: does it fit in a day, or take longer?

- **Spells** is what fits in a day: spells, wards and cantrips. A collection is a filter
  above the list, and a combination is a row that is prepared like a spell.
- **Quests** is what takes longer: quests, campaigns and challenges, in one list of what is
  under way. Each kind says how it differs where one is started.
- **Skill tree** is what could be added.

The two not picked: a contents page of chapters, which put everything one more tap away, and
two pages for "yours" and "find more", which put the skill tree deeper.

Claude's calls to build it, for the owner to judge:

- The filters are always there, because Cantrips is also where the starter ones are added.
- One **New** button asks what kind to write. Making a spell is one more tap, and every kind
  says what it is.
- A mastery review is one line until it is answered.
- With only quests to start, the Quests page has a plain button instead of a list of one.
- A spell learned as a cantrip is listed only with the cantrips.
- The level 19 campaigns keep working. Whether quests replace them is still open.

## A preview and a real site (2026-12-26)

The owner registered dailyspellslots.com and dailyspellslots.app. How they are used is
`status: proposed`:

- Merging updates the preview on GitHub Pages. The real site changes only when someone
  presses **Run workflow** on the Release workflow, so half-finished ideas can still be
  merged and tried.
- A release moves a `release` branch, and Cloudflare builds that branch itself. No
  Cloudflare key is stored on GitHub, so there is none to leak or renew. The branch is
  never forced, so a release is always something that was merged.
- The app is served at dailyspellslots.com/app/ and nowhere else (see *The website and the app* below). A browser keeps saves per
  address, so a second address that also worked would look like a lost character. The
  .app and the www addresses redirect, and Cloudflare's own workers.dev address is off.
- The preview's address stays as it is. It isn't redirected, because that would strand
  any character still saved there.
- The site is plain files with no code running on the server, so there is no usage
  limit to hit. That is also why the redirects are Cloudflare rules, not code.
- Headers do what the page can't do for itself: they stop other sites from showing the
  app inside their own page, and keep browsers on https. The rest of the content policy
  stays in `vite.config.ts`, so both sites get it.
- Cloudflare adds a visitor tracking script to pages by default. It was there on the first
  release, and the content policy kept it from loading. A `no-transform` header now stops
  Cloudflare from adding it, because usage counts are to be opt-in.
- The two sites are told apart when they are built. `npm run build` makes the real one, and only
  `npm run build:preview` adds the label and the debug buttons, so forgetting something
  can't put them on the real site. Someone who was testing there when they went away still gets
  **Put my save back**, or their real save would be stuck.
- The preview asks search engines to skip it with a tag in the page. A `robots.txt` wouldn't work,
  because they only read one at the top of an address, and that part belongs to github.io.
- The privacy page is a plain page of its own, so it opens before the app does and can be
  linked to. It says only what is true today, including what Cloudflare can see.
- The app asks the browser to keep its save when space runs low. Firefox answers that with a
  question to the player, so it isn't asked there. A backup is still the only sure copy.
- Wrangler, Cloudflare's tool, is a development package so that its version is pinned
  and the headers can be tested before a release. None of it reaches the app.

## The website and the app (2026-12-26)

The owner asked for a website at the .com that explains the app and can be found in search,
with the app behind it, and left open whether the app should be on a subdomain. They approved
the launch on 2026-12-27: "your last website take looks good let's launch it". The address was put to
them as a question first and they didn't pick, so it can still be raised:

- **The app is at dailyspellslots.com/app/, not app.dailyspellslots.com.** Browsers keep saves
  per address, and a path is the same address. Every character stays where it is, and there
  is nothing to set up on Cloudflare. A subdomain would mean moving each save by hand.
- **The price is that the website could read saves.** So its pages have the app's content
  policy (plus a font), and no outside scripts, embeds or analytics may go on them. If the website ever
  needs those, one of the two has to move to another address first.
- **Copies installed earlier open the first page.** `public/open-app.js` sends them on to
  the app before anything is drawn. Offline, on a connection that takes over 3 seconds, or when
  the site answers with an error, the service worker gives them the app right there. That is why the worker still covers the whole site, and why the app's identity
  (`id` in the manifest) is still the first page: phones see one app, not two.
- **The worker never keeps the website's pages,** except privacy, so they are always up to date, and
  visiting the website stores nothing. It only answers for `/app/` and the first page, which leaves
  room for other paths, such as `/api/`.
- **The app asks search engines not to list it.** They should find the page that explains it.
- **The website uses the name of the domain, Daily Spell Slots.** Searches for "spell slots" alone are
  about D&D rules. The app's own name is unchanged and still open.

What the pages aim at, from looking at what comes up in search: a gamified or RPG to-do list,
planners that limit you to a few tasks, habit trackers without streaks, and what
spell slots are. The website doesn't mention spoon theory (the owner, 2026-12-28). Each page answers one of those for someone who asked, and works
without the app: the spell slots page explains how to do it on paper. There are no pages made only to
rank. They describe what the app does today. “Free in your browser” is about the current web app.
Check that line before a pricing change or store launch.

The look is the app's own: violet for what you can do, gold for what is done. The headings use Grenze, a typeface partway
between a book face and blackletter. The pictures are taken from the real app by `npm run website-pictures`.

### Planning around energy (2026-12-28)

The owner chose “I plan for more energy than I actually have. I want a day that fits.”
as the reason to lead with. The website shows a 1-spell day. If you prepare 1 spell and
cast it, you earn the same finish bonus as someone who prepared and cast 6. The XP
for the spells themselves differs. A slot is a choice the player makes. The app
doesn't measure anyone's energy.

The old example asked visitors to finish 3 tasks. Now they choose 1 of 3 and cast it.
That's the whole sample day. Nothing about that choice goes into a save or onboarding.

## Nothing moves by itself (2026-12-26)

The owner said: "I see text that gets added and removed that moves things around. I don't
think we should be doing that at all." Asked whether to lock that in as a rule for the whole
app, the owner said yes, so it is decided: **nothing that comes and goes may move the rest of
the page.** The page may still move when someone opens, closes or drops something, or when
there is an error. Those exceptions are Claude's, and were put to the owner with the question.

A check that makes 46 taps, holds and typed changes found that 29 of them moved something on
a 360px screen, some by more than 100px. How each is fixed is Claude's choice, and can change
as long as the rule holds:

- **Less text comes and goes.** The hint for a first cast is now part of the spell's own line.
  The Spellbook's line about full slots is a short note beside **Prepared**, always there.
- **A line that changes keeps room for the longest thing it can say.** That is `Room` in
  `src/ui/Still.tsx`. It covers a spell before and after it is cast, and a quest's next task.
- **A button that goes away leaves its place empty until the page is next opened.** That is
  `Keep`, in the same file.
- **Whatever comes up after a cast goes at the end of Today,** and waits over the bottom of
  the screen while the end is out of view: a milestone, the offer to tap, a stronger spell, a
  goal's last question. One shows at a time. The stronger spell
  is one line that opens, because its full card covered a spell.
- **A row stays under the finger.** Preparing a spell or adding a cantrip in the Spellbook
  marks it where it is. It is sorted into its group when the list is next opened.
- **What someone opens or closes may move things.** Folding a list open, dismissing
  yesterday's ward, dropping a side quest and switching to another page all do what was asked. So may an error.

`npm run verify:still` checks this on every pull request, at two phone widths.

## A fresh reader checks the copy (2026-12-26)

The owner asked for "a subagent check to check copywriting choices" after "Level 5 is
ready" reached the level bar: "That's not good copywriting." The writing guide existed
and the line broke none of its ten rules, so more rules wouldn't have caught it.

What was missing is a reader who doesn't already know what the line means. So text a
player sees or hears is read before it merges by a subagent that didn't write it and isn't told
why it is worded that way (`docs/agents/copy-review.md`). Its first question is whether
anyone would say the line aloud. Tried on the whole app, it found over a hundred lines to
reword. It put "Level 5 is ready" first in its part, but that proves little: the reviewer
may have seen the owner's complaint in the background a session hands its subagents.

- **It advises, and the author decides.** Taste calls, such as names and big moments, go
  to the owner as before and after.
- **The owner's ear is the baseline.** Lines they turn down go in a table in
  `docs/WRITING.md`, which every review reads first.
- **It isn't part of the automatic checks.** A script can't judge this, and it would need
  a paid key in the public repository.

### The same for how screens look

`status: proposed`. The owner said "I shouldn't have to be telling you what to do", after
the Level up button was drawn around the XP bar with the level left outside it. A design
review built the same way is on trial (`docs/agents/design-review.md`): a subagent compares
phone-size pictures from before and after, for two rounds at most.

Tried on that button, it flagged the level left outside, though it had seen the same background, and two
things nobody had mentioned: the button ends 6px from the screen's edge where everything
else ends at 16px, and its padding is uneven.

**What it missed (2026-12-26), `status: proposed`.** The website heading "More than one kind of thing to do"
passed, and the owner called it "ai slop copy garbage". The review tested lines for faults and had
no test for saying nothing, and the writing guide asked for plain text after a page's
first line. So the review now reads headings on their own, writers draft at least five options for
one, and website headings can carry the voice all the way down the page.

## The simulated people run weekly (2026-12-26)

The owner didn't want to be "overloaded with tests" and named the simulated people as
something to do "periodically", with "better baseline tests more or less every time, like
accessibility and copywriting and security". So `verify:flows` left the pull request checks.

The owner was also clear about the rest: a check that "might not have found something in a
while" is "not really a criteria" for dropping it. If one isn't doing anything, bring it to
their attention, "but don't just stop doing it". `docs/CHECKS.md` holds that rule.

`status: proposed` for the details: Mondays, skipped after a week without changes, and
always before a release. Setup and casting are still checked on every change, by
`verify-pwa.mjs`. Its parts now run side by side, which takes a third of the time and
checks the same things.

## The day opens on what is planned (2026-12-26)

`status: proposed`. Until something is cast, the heading on Focus says "3 spells for today"
where it said "0 of 3 spells cast". The owner doesn't want people to "see a bunch of zeros".
The count starts with the first cast. A day of only wards says "1 ward for today". A mix
says "3 spells for today", since a ward is a spell too.

## When something goes wrong (2026-12-26)

`status: proposed`. An error while drawing a screen used to leave a blank page, and reloading
opened the same screen again.

- **The crash screen goes around the store, not only the screens.** The store saves what
  could be drawn, so a change that breaks a screen is never saved. The save stays as it was
  before that change.
- **Reload opens Focus,** so one broken screen can't trap anyone. Nothing there erases the save.
  Export backup copies it exactly as stored, because the app may not be able to read it.
- **The app never sends a report itself.** It fills in an email or copies the text, and shows
  all of it first. An error's own message can hold a few words from a save, which is another
  reason to show it. The rest is the version, the browser, the screen size and where in the
  code it broke.
- **The address is one setting, `src/contact.ts`,** and is empty until one works. Until then the
  real site offers no reporting, and the preview offers only Copy.
- **Where the character lives is said twice:** once on the first screen and in full
  under **Your data**. There is no reminder to back up, because that would nag. Settings says when
  the browser has agreed to keep the save.

## The path to the app stores (2026-12-28)

The owner asked for clear points at which to wrap the app for phones and at which to rebuild
it natively, then adopted the proposed path as the roadmap "for now". The steps are in
`docs/ROADMAP.md`. This drops the subscription in *Going commercial*, and reverses launching
on the web first with stores later.

- **Friends first.** Wrapping and store accounts cost time and money, and nobody knows yet
  whether anyone but the owner comes back to the app. The owner wants it to test "the core
  experience and flow and stickiness", so quests and campaigns come out first.
- **Wrapped, not rebuilt.** A wrapped app reuses everything already built and tested, and
  widgets and a watch app can still be added to it. A rebuild has to be earned by complaints
  the wrapper can't fix.
- **Stores without accounts.** Saves move from the browser, which can clear them, to the
  phone's own storage. The stores handle payment, tax and refunds. That leaves no server to
  run, and the owner wants as little upkeep as possible.
- **The web app ends as a full app once the stores are live,** so there is one version to
  look after. People using it get a way to bring their save along first.

Accounts, sync, reminders (*moved up 2026-12-30: see Reminders*) and web payments move to later. The thresholds for moving on are
Claude's guesses, for the owner to change.

## Reminders (2026-12-30)

The owner moved these up, ahead of the usage counter and the stores: "we should build out
notifications as well so people can set reminders for the morning and evening and whenever".
So they are times in the day, not a time on each spell as the plan of 2026-12-26 had it.

The owner also chose Cloudflare to send them for the web version, after seeing OneSignal,
Firebase and waiting for the store apps beside it. The reasons are under *The server* below.

The rest is `status: proposed`, and Claude's:

- **Morning and evening are there to start with, both off.** Nothing asks for permission until
  someone turns one on, because a browser that is told no can't ask again.
- **What one says is worked out on the device.** The app writes the lines for today and
  tomorrow ahead of time, and the service worker looks one up when a push arrives. A push
  holds only the reminder's id, so the server can't leak what it never had.
- **Spell names are left out unless asked for,** reminder by reminder. A lock screen is public.
- **A rest day is quiet,** except for a reminder in someone's own words. That could be medicine.
- **Nothing mentions what wasn't done or how long it has been.** They stop when the app hasn't
  been opened for two weeks. Three days, as first planned, would stop a reminder for the
  person who needs it to come back.
- **Late ones are dropped.** One that can't be delivered within an hour never comes.

**The server.** No web app can send a reminder while it is closed, so something else has to.

- **On Cloudflare, in the same Worker as the site.** OneSignal's script would run where it can
  read everyone's saves. Firebase only sends at once, so it would need the same timers. Neither
  handles a time each person picks without code of ours.
- **One Durable Object for each device,** with its own timer. Nothing goes through a list of
  everyone, and forgetting a device deletes all there is about it.
- **The sending is a library,** `@block65/webcrypto-web-push`. `@pushforge/builder` is better known
  for Workers, but it still used a draft form of the encryption, which isn't what Apple asks for.
  `worker/worker.test.ts` opens a message the way a browser would, to catch that again.
- **The server makes its own keys** and keeps them, so there is no secret to copy anywhere.
  Losing them would turn everyone's reminders off until they next open the app.
- **It only sends to the browsers' own push services,** or anyone could have it call any address.

Once the app is wrapped for the stores, a phone can schedule these itself and the server can go.
Everything that would change is behind `src/remind.ts`: the screens and the wording stay.
The preview can't send any, because GitHub Pages only serves files.
