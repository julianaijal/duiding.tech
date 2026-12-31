# A9 kabinetsperiode-filter: does the current snapshot justify building it?

Short answer: **no, not against the 2026-12 snapshot.** The six-month `GestartOp desc $top=3000` window covers 17 June 2026 through 17 December 2026. In that window every motion sat under a single cabinet (Jetten I, sworn in 23 February 2026). A filter with one option is dead infrastructure. A9 should stay deferred until either the snapshot historically widens past a cabinet-fall date or a reader explicitly asks to compare periods that our window does not contain.

A10 (party-vs-party matrix) and A11 (coalition alignment) list A9 as their period-infrastructure, so this defer propagates. A12 (controversy score) is period-agnostic and keeps standing on its own merits.

## What the snapshot shows

Source: `apps/politiek/src/data/recent-moties.json`, version 2026-12-31 (manifest fetchedAt `2026-12-31T12:29:27Z`, 3000 items, 2629/371 decisions, 44693 faction rows).

Distribution by `gestartOp` month, fed through `jq -r '.items[].gestartOp' | awk -F'T' '{print $1}' | awk -F'-' '{print $1"-"$2}' | sort | uniq -c`:

| Month | Moties |
|---|---|
| 2026-06 (from 17-06) | 604 |
| 2026-07 (recess from mid-month) | 225 |
| 2026-08 | 0 (recess) |
| 2026-09 | 659 |
| 2026-10 | 585 |
| 2026-11 | 562 |
| 2026-12 (through 17-12) | 365 |
| **Total** | **3000** |

First `gestartOp`: 2026-06-17. Last: 2026-12-17. The `top=3000` buffer already drops everything before 17 June 2026, so the start date is a function of the snapshot width, not a political boundary.

`vergaderjaar`: 1084 items in `2025-2026` and 1916 in `2026-2027`. This splits on Prinsjesdag, not on a cabinet transition.

## Cabinet coverage of the window

- Kabinet-Schoof (PVV, VVD, NSC, BBB): sworn in 2 July 2024, fell during 2025, continued demissionair until 23 February 2026. Its demissionary period ended **nearly four months before the snapshot window starts**.
- Kabinet-Jetten I (D66, VVD, CDA): sworn in 23 February 2026 (per [parlement.com kabinet-Jetten](https://parlement.com/node/46921) and [rijksoverheid ontslagverlening](https://www.rijksoverheid.nl/actueel/nieuws/2026/02/23/ontslagverlening-en-benoeming-kabinet)). Covers the entire 17 June 2026 through 17 December 2026 snapshot.

So **every** motion in the current snapshot was filed under Jetten I. A `?kabinet=` query parameter against the current data returns either the full set (if selected) or the empty set (if any other cabinet picked).

## Why A9 as currently scoped does not clear the research-spike gate

The A9 roadmap entry (added via PR #147) asks whether "a reader would actually compare across cabinets, or is 'last 6 months' what they want". The snapshot supplies the answer de facto: last 6 months **is** last cabinet, so for this data the two filters are the same filter. The two interact only when the snapshot straddles a cabinet transition or widens past one historically. Neither condition is true today.

A10's research-spike question ("does 2629 direct-vote decisions produce a stable party-vs-party matrix") is independent of A9 and can be evaluated on its own data. A11 is dependent on A9 (needs a coalition definition per period), but since the whole window sits under one coalition, that definition degenerates to the Jetten I coalition and can be hard-coded for a first version without the A9 scaffolding.

## What would change this decision

Build A9 the moment one of these becomes true:

1. **Snapshot widens past a cabinet-fall date.** The current `top=3000` captures ~6 months of plenary motion activity in a sitting period. Pushing it past 1 July 2024 would pull Rutte IV motions into the window (two cabinets: Rutte IV through 1 July 2024 and Schoof from there). Pushing it past 23 February 2026 would split the window between Schoof (demissionair) and Jetten I. Scaling thresholds for this knob are already in `docs/roadmap.md` §Scaling thresholds.
2. **A reader asks for a comparison the current window does not contain.** Any concrete query along the lines of "how did X party vote during Rutte IV vs Jetten I" is outside the current data by construction and the first surface that comes up short, rather than A9 as spec'd here, points at the right fix (snapshot width, or a longer-term archive join).
3. **Kabinet-Jetten I falls during the window.** Possible but not predictable from this seat. Would bring A9 up to one meaningful transition (Jetten I to whatever follows). Even then, a boolean "Jetten I / post-Jetten" slice is simpler than an N-option kabinet selector.

## Recommendation

Keep A9 in Wave 3.A' with status **deferred, pending snapshot widening or reader request**. Update the roadmap entry to point at this spike as the specific research-spike evidence that justified the defer. Keep A10 and A12 eligible for their own spikes independent of A9. Mark A11 as "needs coalition definition" but note the coalition is trivially Jetten I's for any aggregate over the current window.

## Sources

- [Kabinet-Jetten, parlement.com](https://parlement.com/node/46921)
- [Ontslagverlening en benoeming kabinet, rijksoverheid.nl (23-02-2026)](https://www.rijksoverheid.nl/actueel/nieuws/2026/02/23/ontslagverlening-en-benoeming-kabinet)
- [Kabinet-Schoof (2024-2026), parlement.com](https://www.parlement.com/kabinet-schoof-2024-2026)
- [Outgoing PM Dick Schoof reflects final cabinet meeting, nltimes.nl (13-02-2026)](https://nltimes.nl/2026/02/13/outgoing-pm-dick-schoof-reflects-final-cabinet-meeting-collapse-inevitable)
