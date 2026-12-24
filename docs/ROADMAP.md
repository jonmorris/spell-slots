# Roadmap: from hobby PWA to commercial product

Set on 2026-12-24: Spell Slots becomes a freemium product with user accounts on
Cloudflare and paid subscriptions, developed to a finished state. Everything
below that is marked *proposed* or *open* is not decided yet.

## Target shape (proposed)

- One Cloudflare Worker serving both the built app (static assets) and an API.
- D1 for users, subscriptions and synced game data.
- Better Auth for sign-in, running inside the Worker.
- A hosted checkout and billing portal, with webhooks as the source of truth
  for who is paid. Card details never touch this app.
- The app stays local-first: it works offline and without an account. Signing
  in adds sync.

## Free and paid

Decided on 2026-12-24:

- **Free:** three base classes (Wizard, Cleric and Druid, for now).
- **Paid:** other classes, each with its own colour scheme. Built, locked, not
  yet on sale.
- **Never sold:** spell slots or XP. A purchasable slot contradicts the premise
  (`README.md → The idea`).

Still open:

- Whether the custom class is paid (built as paid for now).
- Whether any spell books are paid (all free for now).
- Where free play stops: the free classes are "free up to a point". Leaning to
  no cap on the game (paid adds convenience and looks), possibly a level cap.
  To be felt out, not decided.
- Whether sync, backup and long-term stats are paid too (proposed).

## Exploring: progression

Ideas from the owner on 2026-12-24, not settled. No game numbers change yet.

- A streak might add a percentage bonus to the XP earned that day.
- Levels might grant spell slots, cantrips, or things not yet thought of.
- How fast to level, and when new slots arrive.
- Whether each habit also keeps its own streak.

## Agreed, not yet built

- Call the ready-made sets "tomes" in the app, which still says "spell books".
- Every class is a spellcaster, for now. Free: Wizard, Cleric and Druid, in
  place of Warrior, Mage and Ranger. Houseplant Druid becomes Houseplant Witch
  and Chore Goblin becomes Chore Sorcerer.

## Phases

### 0. Decide

- [ ] Finish the free and paid split (above)
- [ ] Price, billing periods, trial
- [ ] Payment provider: merchant of record (handles sales tax and VAT for you)
      or plain Stripe (cheaper per sale, tax is yours)
- [ ] Name and domain, including a trademark search
- [ ] Web only at launch, or app stores too (stores bring their own payment rules)
- [ ] Target launch date

### 1. Foundations

- [ ] Worker project serving the current app, with a preview environment
- [ ] D1 schema and migrations
- [ ] Sign-up, sign-in, sign-out, account deletion
- [ ] Transactional email for verification and reset

### 2. Sync

- [ ] Merge rules for two devices editing offline. The save is one JSON blob
      today, so "last write wins" would silently lose a day.
- [ ] Revisit the 400-day history cap (`docs/DECISIONS.md → History is capped`)
      if long history is a paid feature
- [ ] First sign-in adopts the data already on the device
- [ ] Move off the GitHub Pages address without losing saves: browser storage
      does not follow to a new domain, so existing users need export/import or
      an in-app handoff

### 3. Payments

- [ ] Checkout, billing portal, cancellation
- [ ] Verified, idempotent webhooks
- [ ] Entitlement checks on the server, with a grace period offline

### 4. Finished product

- [ ] Onboarding
- [ ] Accessibility pass
- [ ] Landing and pricing pages
- [ ] Privacy policy, terms, refund policy, support address
- [ ] Error reporting and privacy-respecting analytics
- [ ] Backups and a tested restore

## What only the owner can do

- Create or connect the Cloudflare account and the payment provider account
  (identity and bank details).
- Buy the domain.
- Approve legal text, and get advice on it if wanted.

## Before launch

- **Repository visibility.** This repository is public and has no license file,
  so the code and this plan are readable by anyone.
- **Game vocabulary.** "Spell slot" and "cantrip" come from tabletop RPGs. The
  5e System Reference Document is released under CC BY 4.0; check what that
  covers and avoid Dungeons & Dragons branding.
- **Competition.** Energy-budget planners built on spoon theory already exist.
  The hard cap and the levelling are what to lead with.
