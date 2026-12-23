# Retest with 2 people — after the copy/UX fixes

Goal: test whether the found and fixed points are now understandable, before the
larger group of 5–8. This is still a small test (n=2), not
representative validation; it is a decision point: continue or adjust.

When: after deploying latest main to production. Use the live site;
don't test on the old version. Log the URL and the deployment/commit.

Registered: the fixes are live at commit b6455cf (22 December 2026);
`npm run check:deploy` is green (16 ok, 0 warnings, 0 problems). The
session can start.

## Technical live check (22 December 2026)

To be clear: an automated browser check on the live site has run the
core tasks from this protocol. 12 of 12 checks green: searching for
2026Z28567, the dialog with 17 factions and 77/73/0, the link to the detail page,
the explanation for "withdrawn", row 2026Z26856 with "No subpage" without
a detail link, and filter "no vote" + "energy" (31 of 250).

This is not user research and not a replacement for the 2-person retest:
it catches deploy and JS errors, not understanding or preference.

Who: 2 people, preferably one who works with Tweede Kamer data weekly and
one who does it rarely. Not two power users. 20–30 minutes per person,
online with screen sharing (recording only with consent) or in person.

## Before the session

- The fix must be live; check with `npm run check:deploy` (must be green).
- Have two motions ready: `2026Z28567` (with a vote) and `2026Z29096` (newest).
- Pick a motion from "recently changed" without a subpage, for example
  `2026Z26856` (shows "No subpage" and "View House document").
- Notesheet and, with consent, a screen recording. Explain that you are not
  being evaluated and that they can stop.

## Tasks (think aloud)

Facilitator: "Think out loud about what you see and do. I won't help before you
have been stuck for about two minutes; then I'll ask what you see."

1. Home — "What can you find on this site? Choose one page you would open
   and tell me why." Check that the two /actueel lists and the dates match
   what they say.
2. `/overzicht` — "Find motion 2026Z28567. What does the vote say, and how do you get
   to the 17 factions and the Tweede Kamer document?" Success: finds
   the item, opens the dialog, reads 77/73/0 (or the counts), uses "To the detail page" (or
   closes and uses "Detail page"), opens the Tweede Kamer document, and on the
   detail page understands "withdrawn" as a flag, not as "accepted".
3. `/overzicht` — "Filter on motions without a vote and search 'energy'. How many
   remain? What does 'no vote' mean?" Success: filters and searches,
   reads the number, and says that no vote doesn't mean "rejected".
4. `/actueel` — "Set to 'recently changed'. Find a motion with and one without
   'Open detail'. Why do some miss the link?" Success: toggles, finds
   both, and explains that the 250 subpages belong to the started set; for
   the other motions people use the Tweede Kamer document.
5. Closing — "In your own words, explain what this snapshot is and what you
   can't expect." Success: mentions 250 of 67.170, the date, faction level
   (not person level) and the lack of treatment/execution.

- If someone gets stuck: note where/how long, "what do you see?", then one hint.
  Note whether the hint made the task easier.
- No corrections during the task; ask afterwards.

## Pre-agreed threshold
Both people must:

- complete tasks 2 and 4 unprompted or with one hint;
- understand "withdrawn" as a flag, not as "accepted/rejected";
- not see "no vote" as "rejected";
- understand the /actueel notice or, at a neutral question, explain why
  some motions have no "Open detail".

If one person stumbles here: fix the specific copy/placement and retest with
the same 2, before the larger group. Don't move to 5–8 with a known
misunderstanding.

## Questions after

- What was clear, what was confusing?
- What did you expect to be there that wasn't?
- How much do you trust the data? What are you missing?
- Would you use it? For what, and how often? (Base it on behaviour, not politeness.)
- Would you recommend someone? Why/why not?

## Resultsheet

| Participant | Task 1 | 2 | 3 | 4 | 5 | Hints | Notes/quotes |
|---|---|---|---|---|---|---|---|
| P1 |  |  |  |  |  |  |  |
| P2 |  |  |  |  |  |  |  |

Tally: unprompted fully / with hint / not; how many understand "withdrawn" and
"no vote"; the /actueel notice found or only after prompting.

## Decision

- Green: both people meet the threshold → move on to 5–8 people
  (`docs/usability-test.md`).
- Amber: one stumbling point → fix, retest with the same 2, then the larger
  group.
- Red: several people don't understand the scope → fix the information/architecture
  first; no new features.

## What this doesn't prove

No demand, willingness-to-pay, retention or scale. n=2 is a decision point
for the next step, not final proof.