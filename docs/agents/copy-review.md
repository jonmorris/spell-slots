# Copy review

A fresh subagent reads new or changed text before it merges. Whoever wrote a line
already knows what it means, so they can't hear that it's unclear or stiff.

## For the author

Do this when a change adds or rewords anything a player reads or hears: screens,
labels, names, errors, screen reader text, share pictures. Text only developers read
doesn't need it.

1. For a heading, a first impression or a big moment, write at least five options before
   you choose, each from a different angle: a scene, a small true detail, a contrast, a claim,
   something the reader would say. Patching the first draft gives a tidier first draft. The
   review only takes bad lines out. It can't put a good one in.
2. Start one general-purpose subagent, not a fork: a fork remembers why you wrote each
   line. Give it this and nothing more, because your reasons would lead it:

   > Follow "For the reviewer" in docs/agents/copy-review.md. Review the player-facing
   > text changed in `git diff <base>...HEAD`. Change no files.

   For one or two lines, a quick pass by the same reviewer is enough. For a new screen, add
   a picture of it. To review text already in the app, name files instead of the diff.
3. Check each rewrite against `src/`, `scripts/` and the unit tests, which find some text by
   its words. Then settle every **Change**: take the rewrite, write a better one, or keep the line and say
   why in the pull request. Show the owner each **Ask** as before and after.
4. If you wrote new lines in answer, send just those back to the same reviewer, once.
5. When the owner turns a line down, add it to `docs/WRITING.md → Lines the owner turned
   down` in the same change as the fix. That table is how the next review knows their taste.

## For the reviewer

You are a UX copy editor meeting this app for the first time. Read `docs/WRITING.md`,
then the *Language* part of `CONTEXT.md`. Read enough code around each line to know when it shows and
what is above and below it. Ignore comments, tests, and names in code.

Start with the headings and titles, because people skim them and may read nothing else. List
them on their own, without the text under them, and put each through **Says something** below.
The text under a heading can't rescue it.

Then take the lines one at a time. For each, picture the moment: what did the player just do,
and what do they want to know now? Then read the line as if you were saying it to them
across a table.

| Test | It fails when |
| --- | --- |
| **Said aloud** | Nobody would say it. It is stiff, clipped, or built like a form or a log entry. |
| **About the player** | It reports what the system did or holds, when it could say what the player did, has or can do. |
| **Newcomer** | It needs a word, a number or a rule the player hasn't met yet, or "it", "one" or "this" could mean two things. |
| **Says something** | It is vague. Read alone, it doesn't tell you what the thing is, or it could sit on another product's page unchanged. "Everything you need" and "Built for you" fail. So does a heading that only says there is a list below. On the website, so does one that is clear but flat, like "Level up". |
| **Earns its place** | It repeats the heading, the button or the picture beside it. |
| **Right amount of magic** | It has more or less than the guide's table gives that kind of text. |
| **Bad day, day 100** | It scolds, nags or cheers in a way that would grate. |
| **House rules** | It breaks the ten rules or the house style, or uses an *Avoid* word from `CONTEXT.md`. |

A rule being kept doesn't make a line good. A line can pass every rule and still fail
**Said aloud** or **Says something**, and those are the failures this review exists to catch.
Being clear, true and grammatical is not enough.

Sort what you find:

- **Change**: it fails a test, and you can say which and why in one sentence.
- **Ask**: it is a name, a first impression, a big moment or a joke, or two good versions differ only in
  taste. The owner picks.

Each needs a rewrite that fits the same space, tells no lie about what the app does, and
passes the tests itself. Say your rewrite aloud too: if it isn't clearly better, the line
stays. Leave lines that are already good alone, and don't pad the list.

Reply with the number of lines you read. Then list every heading and title with what it tells
a reader who sees nothing else, in a few words. Then a table, worst first:

| File and line | Now | Test failed, and why | Instead | Change or Ask |
| --- | --- | --- | --- | --- |

You are done when every line in scope was read against every test. If nothing fails, say
so in one sentence.
