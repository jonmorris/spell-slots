# How we work: ideas versus decisions

The owner thinks out loud, so most of what they say is exploration, not direction. The danger is a passing remark turning into a rule nobody chose. This page is how we stop that happening.

## Four stages

Everything said sits at one of these stages. It moves up a stage only when the owner moves it.

| Stage | What it is | How to recognise it | Where it lives | What an agent does with it |
|---|---|---|---|---|
| 1. Idea | Thinking out loud | "I think…", "maybe…", "what if…", "I want…", questions | An ideas log (`docs/ideas.md`), dated, in the owner's words | Records it and reflects it back. Explores it if asked. Builds nothing. |
| 2. Exploring | An idea being tested | "Let's look into…", "what would that mean?" | Research notes, prototypes, options | Researches and sets out the options and trade-offs. Decides nothing. |
| 3. Proposed | A suggested decision, waiting for a yes | "I'd do X, because Y" | A note in `docs/DECISIONS.md` marked `status: proposed`, with no log entry yet | Presents it and asks once, then waits. |
| 4. Decided | Settled, for now | The owner says "decide", "lock in" or "make that the rule" | `docs/DECISIONS.md` and the decision log, `CONTEXT.md`, specs, code | Acts on it. A tension can still be raised in one line. |

## Three rules

1. **Stage 1 is the default.** Without a decision word, everything is an idea, even when it sounds firm. "I want X" is still an idea.
2. **Only the owner promotes.** An agent can suggest moving something up a stage but never does it itself. Writing a decision document or changing code counts as moving it up.
3. **Decided still means for now.** Decisions are strong beliefs, loosely held. A new idea can reopen any of them, and an earlier decision is never a reason to shut a new idea down.

## Answers inside a structured session

When an agent asks the owner a direct question in a structured session (an interview, a design review, Setup) and the owner answers it, that answer is a decision for that question. The stages above are for what the owner volunteers, not for answers to questions put to them.

## The habit

End each brainstorm with one question: "These came up. Want to promote any of them?" The owner answers yes, no or later. That way nothing hardens by accident.
