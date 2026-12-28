# Writing guide

For anything we write for Spell Slots. **Set the scene, then say it plainly.**
The names, headings and big moments carry the magic. The words someone acts on
are ones they would use anyway.

The words the app uses for things are in `CONTEXT.md`. Why it never scolds is in
`DECISIONS.md → Voice`.

## The voice

We sound like a good Dungeon Master: one line to set the scene, a clear account
of what you can do, then out of the way. Dry, warm and unhurried. The player is
the hero, so we never perform at them.

Flat lines usually report what the system did. "No spells prepared" is a status.
"Your spellbook is open" is an invitation, and the button below it still says
**Prepare a spell**.

## How much magic goes where

| Text | How much | How it works |
| --- | --- | --- |
| Names of things | Most | Spell, ward, cantrip, Hearth. A good name does the work, so the sentence around it can be simple. |
| Level ups and finishing things | Plenty | One line with some feeling, then exactly what you got. |
| Welcome screens and ability offers | Some | The first line sets the scene. The next explains it with no flavor at all. |
| Empty screens and the day's heading | A touch | A small image, next to a button that says what to do. |
| Hints | Only our own words | "Press and hold to cast" |
| Buttons and labels | Only our own words | A plain verb and the thing: "Close milestone", "Prepare a spell". |
| Settings, errors, backups and erasing | None | Someone may be worried about losing something. |
| Spells people do | None | "Clear out one drawer" should be obvious at a glance. |

## Hear the difference

The owner chose the "Right" tone on 2026-12-26. The lines are examples of it, not
approved copy, and the app may not use them yet.

| Where | Too flat | Right | Too much |
| --- | --- | --- | --- |
| Welcome | You can only do so much in a day | Even wizards run out of spells | Even the mightiest mage must rest |
| Today, empty | No spells prepared | Your spellbook is open | Your spellbook lies open, its pages bare |
| Today, finished | 3 of 3 spells cast | Done. Take a long rest. | Your magic is spent. The hearth awaits. |
| Level up | 4 slots | Your magic runs deeper: 4 slots a day | The arcane stirs within you: 4 slots a day |
| A level waiting | Level 6 is ready | You reached level 6 | A new power stirs within you |
| Harder version | Ready for the next one? | Ready for a stronger spell? | Your power grows. Dare you attempt more? |
| Progress, empty | What you do shows up here. | Every spell you cast gets written here. | Your legend is yet unwritten. |
| Multi-day spells | Give a spell something to add up to, such as 320 pages. | Some spells take weeks. Set a total, such as 320 pages, and use one slot each time you work on it. | Great works are not wrought in a day. |
| Button | Unprepare | Put back in Spellbook | Return to the tome |
| Backup error | That file could not be read as a Spell Slots backup. | That file isn't a Spell Slots backup, or it's damaged. Choose another one. | This scroll cannot be deciphered |

## Lines the owner turned down

Their ear is the baseline. Each of these kept the rules below and still sounded wrong,
so look for the same trouble elsewhere. Add to it whenever the owner turns a line down.

| Line | What was wrong | Now |
| --- | --- | --- |
| "When you've done a spell, press and hold to cast it." | "A clunky sentence", in the owner's words. Nobody talks like that. | "Finished one? Press and hold to cast it." |
| "What matters today?", as the first thing in the app | Cold. It asks for something before saying hello. | A welcome comes first. |
| "Tree", on a tab | "Not a good enough label". It doesn't say what kind. | "Skill tree" |
| "Complete one lesson", as a spell to pick | Vague and specific at once: which lesson? | Things people already want to do, such as "Clear out one drawer". |
| "More than one kind of thing to do", as a heading on the website | "AI slop copy garbage", in the owner's words. It's vague and says nothing about the app: it only announces that a list follows. | "No wizard spends a slot on making the bed" (proposed) |
| "When the last slot turns gold, you’re done", as a heading on the website | "Too literal", in the owner's words. It describes the screen instead of how the day feels. | "Even an Archmage can have a one-spell day" |
| "A week in bed won’t cost you a level", and a website that kept coming back to streaks | "You took like a statement you wrote from something we did and are pretending it matters". It answers a worry nobody has, taken from our own notes. | Start from something in the visitor's day: "Your calendar knows you’re free at 6. It has no idea how work went." |
| "Find the other sock" and "Write a will", in a list of things to do on the website | The owner had both removed without saying why. | Ordinary chores and plans |
| A section on spoon theory with a link to a YouTube video, on the spell slots page | "Don't include a link to a YouTube video", and we "should not" mention it | The question it led to: "If I do this, what will I have energy for afterward?" |

## Ten rules

1. **Make sense to someone who has never played D&D.** Players get an extra smile
   from "long rest". Everyone else still reads "rest".
2. **Keep instructions out of the flavor.** If you delete the magical line, the
   screen should still work.
3. **One magical touch per screen of the app.** The second one starts to feel like a costume.
   Website pages are longer: see *Outside the app*.
4. **Use images, not old-timey grammar.** An open spellbook is good. Thee, huzzah,
   "brave adventurer" and "dare you" are out.
5. **Buttons say what will happen.** Use a verb from everyday speech. If no label
   works, the control is probably wrong. On/off switches solved cantrips after
   several labels failed.
6. **One word for each thing.** `CONTEXT.md` has the list. Introduce one new word
   at a time, where it is first used.
7. **Say something new or say nothing.** A second line never repeats the first.
8. **Be specific.** "4 slots a day" beats "more power". If a line could sit on another
   product's page unchanged, it says nothing about this one.
9. **Never scold.** Don't mention what wasn't done. No "only", "still" or "missed"
   about the player, and no jokes about falling behind.
10. **Write jokes that survive the hundredth reading.** Anything seen every day
    stays quiet. Save the bigger lines for rare moments.

## House style

- Sentence case everywhere, including buttons. No exclamation marks.
- Speak to "you". The app doesn't call itself "we".
- American spelling: practiced, color.
- Numerals for anything counted: 3 slots, 10 pages.
- Full stops in sentences, none on buttons, labels or headings that are a single
  phrase.
- A line that changes in place should fit the same space, so nothing on the screen
  jumps.

## Outside the app

On a store page, website or announcement, the headings carry the voice, all the way down
the page and not only the first. Each needs a point of view, a picture or a joke that
belongs to this app: "Laundry counts as experience", not "Level up". The text under a
heading says plainly what the app does. Privacy, backups and prices stay plain throughout.

People skim the headings, so a vague one loses them. The README, decision notes and tickets stay
plain, apart from the app's own words.

## Before a line goes in

- Would someone new know what to do next?
- Does it say something the screen doesn't already show?
- Read aloud, does it sound like a person?
- Is it still fine on a bad day, and on day 100?
- Has someone who didn't write it read it? `docs/agents/copy-review.md` says how.
- If it renames a button, does `npm run verify` still pass? It finds buttons by
  their words.

## Sources

- [Apple's writing guidelines](https://developer.apple.com/design/human-interface-guidelines/writing):
  vary tone by situation, don't get clever with button labels, and let empty screens
  show some voice as long as they stay useful.
- [Mailchimp's style guide](https://styleguide.mailchimp.com/tldr/): humor is
  welcome, but clarity comes first.
- [What's in a keyword](https://www.gamedeveloper.com/game-platforms/card-games-what-s-in-a-keyword),
  on card games: evocative names add flavor, but too many new terms make a game
  harder to learn.
