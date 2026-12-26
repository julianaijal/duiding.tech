# Mission

> **duiding.tech is a reliable news source for Dutch political decision-making, built by collecting, comparing and enriching public data that is not visible in any single underlying source.**

*Scope: this mission statement describes the application at politiek.duiding.tech. The `duiding.tech` brand itself is topic-agnostic — "duiding" means making opaque public subjects understandable through open data. Any future subdomain under `*.duiding.tech` is expected to share this project's ethos (open data, traceability, no invented claims, no personalisation of readers) and to state its own topic-level mission.*

Three verbs, in order of what the site does:

## 1. Verzamelen — collect

The Dutch state publishes a lot. The Tweede Kamer OData feed carries motions and votes. The Eerste Kamer publishes Handelingen via KOOP SRU. The Kiesraad publishes election results. Staatsblad records when a motion becomes law. CBS measures the policy's lived effect per gemeente. Open Raadsinformatie carries matching gemeenteraad decisions. Rechtspraak records how courts read the resulting law.

All of these are already open. None of them cross-link. A reader who wants a full picture today has to browse six different sites and reconcile the identifiers by hand.

duiding.tech brings them **under one roof**, every entry anchored to its original source URL, every derived number anchored to a snapshot timestamp.

## 2. Vergelijken — compare

Each canonical page (a motion, a wet, a verkiezing, a fractie, a gemeente) shows context from adjacent sources *on the same page*. Not as a link that says "read also at kiesraad.nl", but as a resolved number in context: "D66 kreeg 26 zetels bij de verkiezing van 29 oktober 2025" — on the fractie page, with the exact source line, next to the motion activity.

## 3. Verrijken — enrich

The comparison itself produces information that doesn't exist in any single source:

- "Deze motie werd wet X, van kracht sinds Y" is an insight only visible if you join TK OData with Staatsblad.
- "7 van PVV's 26 bij-verkiezing-zetels zijn afgesplitst" is only visible if you compare Kiesraad with the current TK snapshot.
- "Nijmegen heeft een gelijksoortige motie 3 weken eerder ingediend" is only visible if you join TK with Open Raadsinformatie.

Each enrichment lives in a canonical page under its own URL and as a sidebar/band on the related motion page (the hybrid-IA decision, see `roadmap.md`).

## What this excludes

- **No commentary, no opinion.** We publish derived facts with a citation, not editorials. If a number is contested, we say so and link to all contesting sources.
- **No invented data.** Every number on the site is traceable to a source + a timestamp. If a source is silent on something, the site says so — we never fill a gap with a plausible guess.
- **No private data about readers.** No accounts, no trackers, no email list, no personalisation. A reader's visit leaves no trace we can read later.
- **No social-media mechanics.** No ranking by engagement, no "trending now", no comment sections.
- **Not a scraper of walled gardens.** We only ingest data that is open and machine-readable; we do not reverse-engineer private APIs.

## Operational implications

If a candidate feature does not clearly contribute to **collect + compare + enrich**, it belongs in the Backlog until it does. A feature that obscures provenance (e.g. a derived score that doesn't name its inputs, an infographic without a source footnote) should be refused, however popular it would be.

Traceability is enforced at CI level: every data file under `apps/politiek/src/data/` must carry a top-level `verifiedAt` timestamp, and every derived number on a page must link to a source with a date.

## Status

This mission is the frame against which direction decisions are judged. If a candidate feature stops matching the frame, the frame wins — the feature changes or is dropped. A change to the frame itself is a conscious PR through the usual human-gate review, not a drift.
