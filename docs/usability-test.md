# Usability test: the current politics sites

Status: protocol ready; self-test/pilot done (n=1, not representative);
no sessions with real users yet (18 December 2026). See
`docs/usability-results-self.md`.

## What this tests (and what it doesn't)

- Whether a visitor on `/`, `/overzicht` and `/actueel` finds a motion, understands
  the meaning of the data and goes to the official source.
- Whether the limitations are visible and understandable: 250 of 67.170 motions,
  the snapshot date, faction level rather than person level, and the lack of
  treatment/execution and full version history.
- This is not market validation. It says nothing about demand, willingness-to-pay or
  retention; those stay with the R1/R2 interviews in
  `docs/validation-plan-r1-r2.md`.

## Participants

- 5–8 people, 30–40 minutes, remote with screen sharing (recording only with
  consent) or in person.
- Mix: at least 2 who work with Tweede Kamer data weekly, at least 2 who
  rarely search. If it works, 1–2 people with less confidence with
  data/technology.
- Not only your own followers. Include 1–2 critical or negative cases: someone
  who only uses the official site or who is sceptical.
- Don't pitch during the test. No account needed; the site uses no
  tracking or ads.

## Invitation and screening

Send a short, personal invitation; no sales or pitch.

> I'm working on a public site about Tweede Kamer motions (duiding.tech) and
> want to have 5–8 people test whether the site is clear. This is a
> user test, not a sales conversation: 30–40 minutes, online or in person.
> I'm only taking notes (and possibly a screen recording with your consent);
> you can stop at any time. Are you in? And if you don't follow much Tweede
> Kamer information, that's interesting to know too.

Screening (3 questions):

1. How do you follow Tweede Kamer information? (never / sometimes / weekly /
   daily; do you work with it?)
2. Where do you look for motions or votes now? (official site, app, news,
   colleagues, nothing)
3. How comfortable are you with reading data or tables? (yes / a bit /
   not much)

Find a mix: people who work with the data weekly and people who rarely;
include one or two critical people. Don't ask "would you use this?", ask what
they do now.

## Before you start

- Use the live site once the fix for `/actueel` is live. Before the
  session: `/overzicht` shows 250 items, `/actueel` has both toggles,
  and a detail page with a vote (for example `2026Z28567`) shows 17 factions.
- Prepare two example motions: `2026Z28567` (with a vote) and `2026Z29096` (the
  newest, without a vote). Also pick a motion from "recently changed" without
  a subpage (one of the 52). On the live site that fix isn't deployed as of this
  date; test the local build first or wait for the deploy.
- Prepare a notesheet and, with consent, a screen recording. Explain that you
  are not being evaluated and that they can sit out.

## Tasks (think aloud)

Facilitator: "Think out loud about what you think and do. I won't help before you
have been stuck for about two minutes; then I'll ask what you see."

1. `/` — "What can you find on this site? Choose one page you would open and
   tell me why." (Understanding of the offering and expectations.)
2. `/overzicht` — "Find motion `2026Z28567`. What is known, what does the vote
   say, and how do you get to the House document?" (Finding, detail/dialog,
   vote, source.)
   - Success: finds the item, opens the detail or the dialog, sees the 17 factions
     or the counts, and goes to the Tweede Kamer document.
3. `/overzicht` — "Filter on motions without a vote and search 'energy'. How many
   results remain? What does 'no vote' mean?" (Filters and the trap that no vote
   is not the same as rejected.)
   - Success: filters and searches, reads the number, and says that no vote does not
     automatically mean "rejected".
4. `/actueel` — "Set to 'recently changed'. Find a motion and open the details.
   Why do some motions not show 'Open detail'?" (Toggle and subpage scope.)
   - Success: toggles, finds a motion, opens where a subpage exists, and
     explains that subpages belong to the started set; otherwise the visitor
     uses the Tweede Kamer document.
5. Closing — "In your own words, explain what this snapshot is and what you
   can't expect. What would you want this site to do first?" (Understanding of
   250/67.170, the date, faction level and the lack of treatment/execution.)

- If someone gets stuck: note where and how long, ask "what do you see?" and
  only then give a hint. Note whether the hint made the task easier.
- No corrections during the task; ask afterwards.

## Questions after (5 minutes)

- What was clear, what was confusing?
- What did you expect to be there that wasn't?
- Would you use this site? For what, and how often? (Base it on behaviour, not
  on nice feedback.)
- What are you missing?
- How much do you trust the data? What would you need to see to trust it (source, date, state, version)?
- Would you recommend someone? Why, or why not?

## Measurement

Per participant and task: success (full/partial/none), time, errors or
confusion, hint needed yes/no, understanding of the limitations (yes/partial/no),
quotes.

| Participant | Task 2 | Task 3 | Task 4 | Scope understood | Total time | Notes |
|---|---|---|---|---|---|---|
| 1 |  |  |  |  |  |  |
| 2 |  |  |  |  |  |  |

Tally: how many of the 5–8 complete the core tasks 2 and 4 fully without a hint;
how many can explain the scope; where do the confusions remain.

Pre-agreed threshold: if fewer than 4 of 6 complete the core task unprompted and
fully, or fewer than 4 understand the scope, fix first before building new
features. Set this threshold before you start and write down the choice.

## Analysis

- Make a table per participant; look for patterns, not outliers.
- Distinguish usage, understanding, trust, and slowness/errors.
- Classify findings as blocking, confusing, cosmetic or desirable.
- Decide: fix now and retest with 2 people, or accept with a limitation. No new
  features beforehand unless the test shows a concrete problem.
- One-page report: the numbers, 3 quotes, the top-3 fixes and the next
  step. Anonymise; no quotes without consent.

## What this doesn't prove

No demand validation, willingness-to-pay, retention or scale. It tests
usability and understanding of the current site. Market validation is in
`docs/validation-plan-r1-r2.md`.

## Practical

- 30–40 minutes per session; two facilitators if possible (one does, one
  takes notes).
- Pilot with one person and clean up the tasks.
- Store recordings and notes securely; set a retention period; share only
  summaries.
- Log the date, browser/device and whether the deploy with the fix was live.