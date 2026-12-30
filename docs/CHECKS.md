# Checks before merging

Do these before merging. Match the depth to the change: a wording fix needs the
automatic checks and a glance at the lists, a new screen needs all of it.

## What runs by itself

### Every change

`.github/workflows/checks.yml` and `balance.yml` run on every pull request. The first also
runs before every release. To run the same on your own machine: `npm audit --audit-level=high`,
`npm test`, `npm run build:preview`, then `npm run verify` and `npm run verify:hosting`, one after
the other because the second builds the app again.

| Check | What it catches |
| --- | --- |
| `npm test` | Broken rules: XP, levels, days, saves |
| `verify-pwa.mjs` | Setup and casting not working, a day that doesn't change, older saves not opening, a broken screen that goes blank or harms the save, the app not installing or working offline |
| `verify:a11y` | Problems a scanner can see on every screen, tap areas under 44px, text cut off at double size, pop-ups that trap or lose the keyboard |
| `verify:still` | Text that comes or goes after a tap and pushes the rest of the page |
| `verify:privacy` | Anything sent off the device, new kinds of stored data, cookies, code hidden in a backup, leftovers after erasing |
| `verify:hosting` | The real site's security headers, that the app works with them, that a reminder tells the server only its times, shows up and is forgotten when erased, and that the preview's label and debug buttons aren't on it |
| `npm audit` | Packages with known serious security problems |
| `balance` | XP that pays too well or too little, and rules that left something out |

Two more are part of every change that needs them, but no script can judge them, so a fresh
subagent does and the author runs it: wording (`docs/agents/copy-review.md`) and, on trial,
looks (`docs/agents/design-review.md`).

### Now and then

| Check | When | What it catches |
| --- | --- | --- |
| `verify:flows`, the simulated people | Mondays, unless nothing changed that week, and before every release (`.github/workflows/people.yml`) | A path through the app that breaks or loses something, such as preparing, sharing or a week away |

It finds buttons by their names, so it can fall behind when one is renamed. When you change
a path it covers, update it in the same pull request and run only that person, such as
`npm run verify:flows -- daily`.

### Changing what runs

The owner decides what gets dropped or runs less often. A check that hasn't found anything
in a while is not a reason: it may be guarding something that hasn't broken yet.

If a check really does nothing, because it can't fail or it repeats another, tell the
owner why and leave it running until they decide. Making one faster is fine, as long as it
still checks everything it did.

A new screen or pop-up isn't covered until it is added to `scripts/verify-a11y.mjs`.
A new line, card or button that appears after a tap has to be added to `scripts/verify-still.mjs`.
A new thing stored on the device has to be added to `scripts/verify-privacy.mjs`.

GitHub also blocks pushes that contain passwords or keys it recognizes.

## What to check by hand

**Accessibility**

- Go through the change with only a keyboard. Can you reach everything, and see
  where you are?
- Does every button's name make sense read aloud, without the picture beside it?
- When something changes on its own, or goes wrong, is it announced?
- Is anything shown only by color, only by movement, or only for a moment?
- With Reduce motion on, does it stay still and still make sense?

**Security**

- Does anything typed, imported or fetched reach the page as HTML, a link or a
  style? It should only ever be text.
- Is a new package really needed? Each one runs its own code when we build.
- Does a workflow ask for more permission than its job uses?
- Did the page's content policy in `vite.config.ts` get looser? Say why in
  `DECISIONS.md`.

**Privacy**

- Does the change store or send something new? Say so in the pull request. Nothing
  is sent without the person choosing it first.
- Does **Erase everything** remove it, and does a backup include it?
- Is what the app says under **Your data** and in `privacy.html` still true? Change the date
  there with it.
- This repository is public. Are pictures, test data and examples made up, with no
  names, emails, health details or real tasks in them?

**Copy**

- Did the change add or reword text a player sees or hears? Then a fresh subagent reads
  it before the merge: `docs/agents/copy-review.md`. One reworded line needs a quick pass,
  a new screen a full one with a picture.

**Design**

- Did the change alter how a screen looks? Then a fresh subagent compares pictures from
  before and after: `docs/agents/design-review.md`. This one is proposed, on trial.

## Before release

These need real devices or a decision, so no pull request can finish them:

- A reminder arriving on a real iPhone, from the Home Screen, and on a real Android phone. The checks make up
  the browser's half, because a test browser has no push service.
- VoiceOver on an iPhone and TalkBack on an Android phone, through setup, a day and
  a level up.
- A contact address that isn't a personal one, set in `src/contact.ts`. The privacy page and **Report a
  problem** both use it, and neither shows until it is there.

The preview on `github.io` has no address or security headers of its own: every site published
there by the same account can read what the app saved in the same browser. Real characters
belong on dailyspellslots.com.
