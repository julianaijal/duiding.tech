---
name: data-refresh-validate
description: Validate a Tweede Kamer data-refresh PR for duiding.tech — manifest/checksum, counts, deterministic checks, deploy criteria. Use when reviewing a PR on branch data/latest, when running the daily refresh, when apps/politiek/src/data/recent-moties.json or its manifest changes, or when the user asks whether a data PR is safe to merge.
---

# Data refresh validation

Daily refresh pipeline: `data:fetch` → `update:data-counts` → `check:data` → build → `check:docs` → PR. Merge stays human; a data-only deploy may follow automatically after deterministic checks (agreed 22-12-2026). Code/feature changes stay fully human-approved.

## Authority: the manifest, not the prose

- Counts and checksums live in `apps/politiek/src/data/recent-moties.manifest.json`.
- `check:data` and `check:docs` compare the data against the manifest (sha256).
- **Do NOT hardcode counts as constants in code or docs.** A daily refresh may legitimately shift them; the manifest must change with the data.

## What a healthy refresh looks like (snapshot 22-12-2026)

- 250 items in the recent-moties snapshot.
- 227 with one direct vote decision, 23 without.
- 17 factions per decision, 150 seats, consistent for/against/did-not-participate counts.
- 3859 faction rows total.
- Source: 67170 motions; we show the 250 most recent.
- All these votes are show of hands — faction-level only, no per-member data.

## Checks to run (in order, before claiming green)

```
npm --prefix apps/politiek run build
npm --prefix apps/politiek run check:data
npm --prefix apps/politiek run check:docs
npm --prefix apps/politiek run check:ui
npm --prefix apps/politiek run check:links
npm --prefix apps/politiek run check:a11y
npm --prefix apps/politiek run check:web-vitals
```

`check:deploy` is manual/live — it needs a deployed URL and the local build; run it AFTER a deploy, not before.

## Data-only deploy exception

A PR that touches ONLY data files (`apps/politiek/src/data/*.json`, the manifest, and the fetch script output) may auto-deploy after all deterministic checks pass. Code, feature, docs or workflow edits in the same PR → human merge required. No mixing.

## Guards

- Never hardcode "250 motions" or "227 with a vote" in constants; read the manifest.
- Never claim "no votes = rejected" in UI copy — absence of a vote decision ≠ rejection.
- Never present per-member vote data for these motions — show of hands = faction-level only.
- Never bypass `check:data`/`check:docs`; if they fail, fix the manifest or the data, don't suppress.
- A workflow that didn't run is a proposal, not proof — paste command output when claiming green.

## Output when reporting

Status, what changed (counts/files/manifest), which checks ran with results, what wasn't verified, risks, merge recommendation (ready/not), and whether the data-only auto-deploy criterion is met.
