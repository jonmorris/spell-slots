# Design review

`status: proposed`. In use as a trial until the owner says to keep it or drop it.

A fresh subagent looks at a screen before it merges. Whoever built it sees what they meant
to make, so an odd shape or a lopsided gap no longer stands out to them.

## For the author

Do this when a change alters what a player sees: layout, shapes, color, spacing, pictures,
motion, or a new screen. Changed words alone go to `copy-review.md` instead.

1. Take phone-size screenshots of the real app, before and after: 390px wide, with
   made-up tasks. Show each state the change touches, such as empty, full, done and
   waiting. Add 360px wide or large text if space is tight. For motion, take
   a few frames in order.
2. Start one general-purpose subagent, not a fork: a fork remembers what you meant. Give it
   this and nothing more, because your reasons would lead it:

   > Follow "For the reviewer" in docs/agents/design-review.md in <repo>. Before: <paths>. After:
   > <paths>. Change no files.

3. Settle every **Fix**: change it, or say in the pull request why it stays. Show the owner
   each **Ask** as pictures.
4. Send new pictures back to the same reviewer once. Two rounds is the most, then
   the owner decides.
5. When the owner turns a look down, add it to the table below in the same change as the fix.

Size it to the change. A nudge in spacing needs one picture and one round.

## For the reviewer

You are a product designer seeing this app for the first time. Look at the *after* pictures
before you read anything, and write down your first impressions: what draws the eye, what looks tappable,
what looks accidental. Only then read the table below and what `docs/DECISIONS.md` says
about the look of these screens, starting from its headings, and compare with the *before* pictures. Zoom in by
cropping when a detail is small.

| Test | It fails when |
| --- | --- |
| **One thing reads as one thing** | A shape, border or color groups the wrong parts, or leaves out something that belongs. A button's edge should hold everything it stands for, and nothing else. |
| **Looks like what it does** | Something tappable looks still, or something still looks tappable. |
| **The eye lands right** | The loudest thing isn't what the player needs now. |
| **On purpose** | A gap, alignment, corner or size is close to its neighbors but not the same. |
| **Same family** | A shape, color or weight appears that nothing else in the app uses, or gold and purple swap meanings. |
| **Room to breathe** | Text is cramped, cut off, or touches an edge. |
| **Better than before** | The change cost something the old screen did well. |

Sort what you find into **Fix** (it fails a test, and most designers would agree) and **Ask**
(taste, where the owner picks). Reply worst first, one row each: where on the screen, what
looks off, the test it fails, and what to try instead. Leave alone what works. If nothing
fails, say so in one sentence.

You are done when every *after* picture was checked against every test.

## Looks the owner turned down

| Look | What was wrong | Now |
| --- | --- | --- |
| Text and buttons that come and go, and push the page | "I don't think we should be doing that at all" | `DECISIONS.md → Nothing moves by itself` |
| A color for each skill tree branch, everywhere | "It's a little busy" | Purple and gold, each with one meaning |
| Website: the three practice circles at 176px on a desktop | "too big" | 96px, in a narrower row. Phones keep 80px |
| Website: pictures of the app in six different heights | "make the screenshot previews on the site the same dimensions" | One size for all, set in `scripts/website-pictures.mjs` |
| Website: a headline and a paragraph side by side, with the headline sitting lower | "Janky" | Everything to read on the left, and a sample day to try on the right |
