# Self-test usability — pilot (no real participants)

Date: 18 December 2026.
Built: local build with the fixes; the live site is still on the old version.
Test person: me (the builder/facilitator), as a pilot. This is **not**
representative usability data and no research with real users. It is a first-person
check to catch clear copy- and UX-problems, as you asked. The real test with 5–8
people stays for later.

## Tasks and results

| Task | Result | Hints/time | Scope understanding | Notes |
|---|---|---|---|---|
| 1. Home: what can you find? Pick a page. | Overview chosen; the site is clear. | Time not reliable (agent-mediated). | Yes, after the fix. | The copy first said "both pages the same 16 December 2026" and "the same 250 motions", while /actueel has two lists (start 17 Dec, change 18 Dec). That was wrong and could confuse a real visitor. Fixed with dynamic data. |
| 2. /overzicht: find 2026Z28567, read the vote, go to the Tweede Kamer document. | Found via search; the dialog showed 77 for, 73 against, 0 abstentions, 17 factions, 150 seats; the Tweede Kamer link worked. | Time not reliable. | Yes. | "Withdrawn: Yes" looked like "completed/accepted"; there was no explanation. The dialog had no link to the detail page with the 17 factions. Fixed: "To the detail page" and an explanation that "withdrawn" is a flag, not "accepted/rejected". |
| 3. /overzicht: filter on "no vote" and search "energy"; what does that mean? | 26 results; items showed "No vote found". The page didn't explain it. | Time not reliable. | Partial. | "No vote" can be read as "rejected". Added to the scope note: it doesn't mean "rejected"; the vote isn't in the snapshot. |
| 4. /actueel: set to "recently changed", find a motion, explain why sometimes there is no "Open detail". | Toggle worked. First item had a subpage; motion 2026Z26856 only had "View House document". The notice was visible and explained the scope. | Time not reliable. | Yes, after the notice. | This behaviour is correct: the 250 subpages belong to the started set. A real user might miss the notice; that is the biggest remaining risk. Test this with people. |
| 5. Explain in your own words what the snapshot is and what it isn't. | After the fix: 250 of 67.170, date, faction level, no treatment/execution. Before the fix: outdated dates on home/overview. | Time not reliable. | Yes, after the fix. | The detail page and the dialog mentioned 16 December 2026 21:22 before the fix, the home page 17 December 20:40. Fixed by using the same dynamic label. |

## Mobile (390 px wide)

- `/overzicht` and `/actueel` (toggle "recently changed" on): no
  horizontal overflow; the key rows and controls stay within the screen.
- The dialog on /overzicht is 350 px wide (x=20–370) and the actions 290 px;
  the dialog is tall and scrolls, which is normal on a phone.
- The /actueel notice is visible on mobile.
- Vision analysis wasn't available (drawing credits), so this is a
  DOM measurement, not a human visual review.

## Detail page (2026Z28567)

- 17 rows in the vote table, headers "Faction / person | Seats | Vote",
  and the summary 77 of 150 seats for · 73 against · 0 abstentions.
- Document panel with document number, type, size, date and "Open Tweede Kamer document";
  back links to /actueel/ are present.
- "Withdrawn: Yes" was there without explanation; the same confusion as in the dialog.
  Added: "Withdrawn is a flag from the source; it doesn't say whether the motion
  was accepted or rejected."

## Keyboard (Puppeteer, trusted key events)

- `/actueel`: Enter on "Recently changed" shows the changes-list and
  hides the started-list; Enter on "Most started" switches back.
- `/overzicht`: Enter on the first "Open details" button opens the dialog;
  two Tab presses move focus to "To the detail page"; Enter navigates
  to the detail page of the first item. The dialog has 17 vote rows (from the previous pass)
  for 2026Z28567.

## What I didn't test

- Real first-time users, mobile, screen readers (axe is separately 0 violations)
  and time-on-task.
- Whether anyone notices the /actueel notice without someone pointing it out.
- Whether the new "To the detail page" link is found.
- The live site: these fixes are live since commit b6455cf;
  `check:deploy` is 16/16 green.

## Decision

- Four copy/UX fixes are adjusted and tested with the local build:
  1. homepage: dates and the two /actueel lists accurate;
  2. dialog: dynamic snapshot date;
  3. dialog: link to the detail page with the 17 factions;
  4. explanation for "withdrawn" and "no vote";
  5. check:ui that checks those new texts/links.
- This is a pilot, not proof for real users. The decision for the
  next step stays: first test 2 people on the fixed build, then
  5–8 people per `docs/usability-test.md`. No new features beforehand.
- The fixes are live (commit b6455cf). `npm run check:deploy` is green:
  16 checks, 0 warnings, 0 problems, including 250 unique detail links
  on /actueel/. Next step: the 2-person retest on the live site.

## Next with people

Use the protocol in `docs/usability-test.md`: 5–8 people, a mix including
critical cases, 30–40 minutes, pre-agreed criteria. Test these
fixes first with 2 people; if they understand the copy and the dialog-link,
move on to the larger group. Note whether the notice at "recently changed"
is found and whether "withdrawn" is still misinterpreted.