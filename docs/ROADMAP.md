# Roadmap: from web app to the app stores

Adopted by the owner on 2026-12-28, "for now". It replaces the plan of 2026-12-24 for a
subscription with accounts on Cloudflare. The numbers are Claude's starting guesses.

This file is public, so it leaves out the business side: prices, targets, and what is
free or paid.

## The path

No step after the first has started. Each one waits for the one before it.

1. **Test with friends.** About ten people use the web app for two weeks, to test the core
   daily flow and whether they come back to it. Quests and campaigns are out for it. New
   features pause meanwhile; fixes carry on. Friends message the owner directly, so a
   public contact address can wait.
   *Move on when* about four still use it in week two without a reminder. If fewer do,
   fix why they stopped first.
2. **Wrap it for iPhone and Android.** The same app inside a small native one, with saves
   in the phone's own storage. Nothing to buy yet. Google asks new personal developer
   accounts for a closed test with 12 testers over 14 days, so the friends can help again.
   *Move on when* saves survive updates and restarts, and nobody hits a serious bug.
3. **Launch in both stores.** No accounts, and no payment system of our own.
   *Move on when* strangers, not only friends, find it worth having.
4. **Add widgets, then a watch app,** as small native pieces inside the wrapped app.
5. **Rebuild natively only if it is needed:** when the app has earned it, and people keep
   complaining about speed or feel in ways the wrapped app can't fix.

## Where it launches

In the App Store and Google Play. The web app is the test version until then.

Once the stores are live, the website stays, with a demo to try and links to both stores,
and the web app stops being a full app. Before that, people using it get a way to bring
their save along: a browser's saves don't follow someone into a store app.

## Free and paid

The subscription is dropped, and so is the split that went with it. What replaces them
isn't described here.

**Never sold:** spell slots or XP. A slot you can buy contradicts the premise (the opening
of `README.md`).

## Later

Behind the stores, not dropped:

- Accounts, backup, and sync between devices. Tickets #5 to #19 were written for the
  subscription, so read them again before building from them.
- Reminders. The plan in `docs/DECISIONS.md → Reminders come before accounts` assumes a
  server. A wrapped app can schedule them on the phone, so revisit it after step 2.
- Quests and campaigns, if the friends test shows people want them.
- Taking payments on the web.
- The opt-in counter of what people use.

## Exploring: progression

The ideas from 2026-12-24 are settled: levels give slots, cantrips, abilities and skill
points, and there are no streaks
(`docs/DECISIONS.md → Nothing repeats, and missed days don't count`).

## What only the owner can do

- Choose and invite the friends.
- Approve each release to the real site.
- Open the Apple and Google developer accounts (identity, bank details and fees).
- Approve legal text, and get advice on it if wanted.

## Before the stores

- **Repository visibility.** This repository is public and has no license file, so anyone
  can read the code and this plan.
- **Name.** It needs a trademark search.
- **Contact.** Strangers need a way to report a problem. `src/contact.ts` is still empty.
- **Game vocabulary.** "Spell slot" and "cantrip" come from tabletop RPGs. The 5e System
  Reference Document is released under CC BY 4.0; check what that covers and avoid
  Dungeons & Dragons branding.
- **Competition.** Energy-budget planners built on spoon theory already exist. The hard cap
  and the leveling are what to lead with.
