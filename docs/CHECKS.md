# Accessibility, security and privacy checks

Do these before merging. Match the depth to the change: a wording fix needs the
automatic checks and a glance at the lists, a new screen needs all of it.

## What runs by itself

`.github/workflows/checks.yml` runs on every pull request. To run the same on your
own machine: `npm audit --audit-level=high`, `npm test`, `npm run build`, then
`npm run verify`.

| Check | What it catches |
| --- | --- |
| `verify:a11y` | Problems a scanner can see on every screen, tap areas under 44px, text cut off at double size, pop-ups that trap or lose the keyboard |
| `verify:privacy` | Anything sent off the device, new kinds of stored data, cookies, code hidden in a backup, leftovers after erasing |
| `npm audit` | Packages with known serious security problems |

A new screen or pop-up isn't covered until it is added to `scripts/verify-a11y.mjs`.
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
- Is what the app says under **Your data** still true?
- This repository is public. Are pictures, test data and examples made up, with no
  names, emails, health details or real tasks in them?

## Before release

These need real devices or a decision, so no pull request can finish them:

- VoiceOver on an iPhone and TalkBack on an Android phone, through setup, a day and
  a level up.
- A privacy policy, and a support address that isn't a personal one.
- A web address of our own. On `github.io`, every site published by the same account
  can read what the app saved in the same browser.
- Hosting that can send security headers. GitHub Pages can't, so another site could
  show the app inside its own page.
- Take out the Debug buttons.
