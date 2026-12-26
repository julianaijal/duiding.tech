# Visible staleness — design + implementation plan

> *This document is thinking-in-progress, not a promise. It captures the implementation reasoning for one feature so others can see how the decision was made; a PR may contest or redirect it.*

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the daily data refresh falls behind, the site degrades visibly on the pages that depend on fresh data — honest about what it is showing — instead of silently serving a stale snapshot.

**Architecture:** One shared `<SnapshotMarker>` component wrapping one pure classification function. Pages that lean on daily data embed the marker; `/actueel/` uses it in band variant, the rest in inline variant. Threshold lives in a new data file so it is lift-able without a code change.

**Tech Stack:** Astro 7.5.2 components (server-rendered, zero client JS), plain CSS variables from existing design tokens, `node --test` for the pure classification logic, `check:ui` for rendered-output assertions.

**Spec:** this document (design in the Design section below; plan in the Tasks section).

## Global Constraints

- All copy user-facing: **Dutch**.
- Component contract: **server-rendered only**, no client-side JS, no hydration.
- New data file must carry a top-level `verifiedAt` — the `check:traceability` invariant.
- Design tokens only — no hardcoded colours; new warning-state uses an existing token or a new one added to `tokens.css`.
- Must not break: `check:ui`, `check:docs`, `check:a11y`, `check:web-vitals`, `check:links`, `check:rules-health`, `check:budgets`.
- Must not touch: `AGENTS.md`, workflows, guardrails, `.claude/**`.

## Review Focus

Inputs the plan does not test explicitly but a reasonable reader will meet:

- **`fetchedAt` is null or undefined** on a page that expects it (corrupt data file, partial snapshot). Expected: marker renders in a safe fallback state (no crash, no "NaN hours ago"); test lives in Task 1.
- **`fetchedAt` is a future date** (clock skew, bad ingest). Expected: classified as `fresh`, never negative-age; test in Task 1.
- **Threshold config file missing** (fresh clone before first commit lands). Expected: build fails loudly, not silently falls back to a default; test in Task 2.
- **`/actueel/` band renders with band variant but the inline variant is used elsewhere** — variant mismatch. Expected: the marker's `variant` prop is validated; invalid value is a build error (Astro catches with TypeScript). Test in Task 2.
- **A CSS accessibility break** — the warning colour fails WCAG AA contrast against `--page`. Expected: `check:a11y` catches it; the warning token must be chosen with contrast in mind.

## Design

### Problem

Snapshots can go stale: the daily ingest might retry three times and fail, or GitHub Actions might queue, or the OData feed might 429 for an hour. Today the site renders the latest snapshot's data unchanged with no indication that it is behind. Mission (`docs/mission.md`) says "betrouwbaar + traceable". Stale data served as if fresh breaks that.

### Decision (from brainstorm, 26-12-2026)

Content-lezing of the trade-off: when data stands still, the site stays up, but tells the reader. No shutdown, no silent fallback. The alert to the maintainer fires first (health-weekly + data-freshness check planned separately); the visitor-facing marker does not wait for maintenance to notice.

### Scope — pages that get the marker

| Page | Variant | Reason |
|---|---|---|
| `/actueel/` | band at top | Staleness bites hardest here; a "most-recent" list that is not actually recent is misleading. |
| `/moties/<nummer>/` | inline in bron-blok | Each motion detail carries a bron-blok already; marker lives there. |
| `/fractie/<slug>/` | inline in bron-blok | Mandate-balk and activity list both lean on daily data. |
| `/verkiezing/2025/` | inline in bron-blok | Afsplitsingen section reads from daily snapshot. |
| `/overzicht/`, `/`, others | *(no marker)* | These show "evergreen" aggregates (counts, Krapste); staleness here is less sharp and would pull reader attention from more informative content. |

### Visual states

- **fresh** (`ageHours <= threshold`): neutral, muted text. Example: *"Snapshot van 26-12-2026."*
- **stale** (`ageHours > threshold`): warning colour + explicit lag. Example: *"Deze gegevens staan stil sinds 23-12-2026 — refresh loopt achter."*
- **band** variant on `/actueel/` when stale: full-width strip above the list reading *"De lijst wordt niet ververst — laatste snapshot van YYYY-MM-DD."*

### Threshold

48 hours. Daily ingest runs every 24 hours; 48h = one missed refresh + a day of buffer before escalating to warning. Lives in `src/data/staleness-thresholds.json` for one-line adjustment.

### Approaches considered

- **A. Shared component, inline on each page.** Chosen. Localised to pages that benefit.
- **B. Site-wide top-strip in Header.** Rejected: maximum visibility, screams even where it is not relevant.
- **C. Per-page context-specific markup, no shared component.** Rejected: drift risk; harder to adjust threshold or copy once.

### What's left to the builder

- Exact warning-token colour (keep WCAG AA against `--page`).
- Dutch copy of the three states — the strings above are the intent; may be tightened for rhythm.
- Where in the motion-detail bron-blok the marker sits (above or below the source URL).

---

## Tasks

### Task 1: Classification logic + tests

**Files:**
- Create: `apps/politiek/src/lib/staleness.mjs`
- Create: `apps/politiek/src/lib/staleness.test.mjs`

**Interfaces:**
- Consumes: nothing
- Produces: `classifyStaleness(fetchedAt: string | null | undefined, now: Date, thresholdHours: number): { state: "fresh" | "stale" | "unknown", ageHours: number | null, fetchedAt: string | null }`

- [ ] **Step 1: Write the failing tests** in `apps/politiek/src/lib/staleness.test.mjs`

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyStaleness } from "./staleness.mjs";

const now = new Date("2026-12-26T12:00:00Z");

test("fresh when inside threshold", () => {
  const r = classifyStaleness("2026-12-25T12:00:00Z", now, 48);
  assert.equal(r.state, "fresh");
  assert.equal(r.ageHours, 24);
  assert.equal(r.fetchedAt, "2026-12-25T12:00:00Z");
});

test("stale when past threshold", () => {
  const r = classifyStaleness("2026-12-23T12:00:00Z", now, 48);
  assert.equal(r.state, "stale");
  assert.equal(r.ageHours, 72);
});

test("stale exactly at threshold boundary rounds to fresh", () => {
  const r = classifyStaleness("2026-12-24T12:00:00Z", now, 48);
  assert.equal(r.state, "fresh");
});

test("unknown when fetchedAt is null", () => {
  const r = classifyStaleness(null, now, 48);
  assert.equal(r.state, "unknown");
  assert.equal(r.ageHours, null);
});

test("unknown when fetchedAt is undefined", () => {
  const r = classifyStaleness(undefined, now, 48);
  assert.equal(r.state, "unknown");
});

test("future fetchedAt classified fresh with zero age", () => {
  const r = classifyStaleness("2026-12-27T12:00:00Z", now, 48);
  assert.equal(r.state, "fresh");
  assert.equal(r.ageHours, 0);
});

test("invalid date string returns unknown", () => {
  const r = classifyStaleness("not-a-date", now, 48);
  assert.equal(r.state, "unknown");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test apps/politiek/src/lib/staleness.test.mjs`
Expected: all seven tests FAIL with `Cannot find module`.

- [ ] **Step 3: Implement `classifyStaleness` in `apps/politiek/src/lib/staleness.mjs`**

Signature pinned above. Edge cases pinned by the tests: null/undefined/invalid → `unknown`; future date → `fresh` with `ageHours: 0`; `<= threshold` → `fresh`; `> threshold` → `stale`. Age rounds down to integer hours.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test apps/politiek/src/lib/staleness.test.mjs`
Expected: 7/7 PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/politiek/src/lib/staleness.mjs apps/politiek/src/lib/staleness.test.mjs
git commit -m "feat(politiek): add classifyStaleness pure logic + tests"
```

### Task 2: Threshold config + component

**Files:**
- Create: `apps/politiek/src/data/staleness-thresholds.json`
- Create: `apps/politiek/src/components/SnapshotMarker.astro`

**Interfaces:**
- Consumes: `classifyStaleness` (Task 1); the threshold JSON.
- Produces: `<SnapshotMarker fetchedAt={string} variant="inline" | "band" />` — reads threshold from the JSON, classifies, renders Dutch copy per state.

- [ ] **Step 1: Write the threshold config** at `apps/politiek/src/data/staleness-thresholds.json`

```json
{
  "_description": "Threshold (in hours) above which fetchedAt classifies as stale; enforced by src/components/SnapshotMarker.astro via src/lib/staleness.mjs. 48h = one missed daily refresh + a day of buffer. Lift here deliberately; the number is the invariant the UI promises.",
  "verifiedAt": "2026-12-26",
  "hoursThreshold": 48
}
```

- [ ] **Step 2: Verify traceability check accepts the new file**

Run: `npm --prefix apps/politiek run check:traceability`
Expected: `Traceability OK: 9 data file(s) each carry a verifiedAt.` (was 8 before)

- [ ] **Step 3: Implement `SnapshotMarker.astro`** reading the threshold from the JSON, calling `classifyStaleness` with `new Date()` as `now`. Variants:

- `inline`: short Dutch text wrapped in a `<p class="snapshot-marker snapshot-marker--<state>">`
- `band`: wrapping `<aside>` with `role="status"`, class `snapshot-band snapshot-band--stale` when stale; renders nothing when fresh.

Copy per state (final strings the builder can tighten but these are the intent):
- fresh inline: `Snapshot van <DD-MM-YYYY>.`
- stale inline: `Deze gegevens staan stil sinds <DD-MM-YYYY> — refresh loopt achter.`
- unknown inline: `Snapshot-datum onbekend.`
- stale band: `De lijst wordt niet ververst — laatste snapshot van <DD-MM-YYYY>.`

Style: use existing `--muted`, `--ink`, `--line` tokens; add one new token `--warn` (hex to be chosen for WCAG AA against `--page`) in `src/styles/tokens.css` as part of this task.

- [ ] **Step 4: Build to verify the component compiles**

Run: `npm --prefix apps/politiek run build`
Expected: build succeeds, no Astro compile error.

- [ ] **Step 5: Commit**

```bash
git add apps/politiek/src/data/staleness-thresholds.json apps/politiek/src/components/SnapshotMarker.astro apps/politiek/src/styles/tokens.css
git commit -m "feat(politiek): add SnapshotMarker component + threshold config"
```

### Task 3: Wire into pages

**Files:**
- Modify: `apps/politiek/src/pages/moties/[nummer].astro`
- Modify: `apps/politiek/src/pages/fractie/[slug].astro`
- Modify: `apps/politiek/src/pages/verkiezing/2025/index.astro`
- Modify: `apps/politiek/src/pages/actueel.astro`

**Interfaces:**
- Consumes: `<SnapshotMarker>` from Task 2; `data.fetchedAt` from `recent-moties.json`.
- Produces: HTML markup on four pages carrying the marker.

- [ ] **Step 1: Add inline marker to motion-detail bron-blok**

In `apps/politiek/src/pages/moties/[nummer].astro`, import `SnapshotMarker`, render `<SnapshotMarker fetchedAt={data.fetchedAt} variant="inline" />` inside the existing bron-blok (above the TK source URL).

- [ ] **Step 2: Add inline marker to fractie bron-blok**

Same pattern in `apps/politiek/src/pages/fractie/[slug].astro`.

- [ ] **Step 3: Add inline marker to verkiezing/2025 bron-blok**

Same pattern in `apps/politiek/src/pages/verkiezing/2025/index.astro`, inside the existing Bron section.

- [ ] **Step 4: Add band to /actueel/**

In `apps/politiek/src/pages/actueel.astro`, render `<SnapshotMarker fetchedAt={data.fetchedAt} variant="band" />` immediately after the `<Header />` and before the first `<section>`. Band renders empty when fresh — no layout shift in the common case.

- [ ] **Step 5: Build + verify no page count change**

Run: `npm --prefix apps/politiek run build && npm --prefix apps/politiek run check:docs`
Expected: 306 pages, check:docs pass.

- [ ] **Step 6: Commit**

```bash
git add apps/politiek/src/pages/moties/\[nummer\].astro apps/politiek/src/pages/fractie/\[slug\].astro apps/politiek/src/pages/verkiezing/2025/index.astro apps/politiek/src/pages/actueel.astro
git commit -m "feat(politiek): wire SnapshotMarker into four pages (moties, fractie, verkiezing, actueel)"
```

### Task 4: UI check extension

**Files:**
- Modify: `apps/politiek/scripts/check-ui.mjs`

**Interfaces:**
- Consumes: built HTML under `dist/`.
- Produces: an extra assertion step in `check:ui`.

- [ ] **Step 1: Extend `check-ui.mjs` to assert the marker renders on each of the four page types**

Add one new check: open a representative motion detail, a fractie, `/verkiezing/2025/`, and `/actueel/` from `dist/`. Assert each contains `snapshot-marker` (inline) or that `/actueel/` contains either `snapshot-marker` or `snapshot-band` (fresh renders empty; test data has today's `fetchedAt` so fresh is expected). On the three inline pages, assert the muted "Snapshot van" prefix is present.

- [ ] **Step 2: Run check:ui**

Run: `npm --prefix apps/politiek run check:ui`
Expected: all existing assertions still pass + the new marker assertion passes.

- [ ] **Step 3: Commit**

```bash
git add apps/politiek/scripts/check-ui.mjs
git commit -m "test(politiek): check:ui asserts SnapshotMarker renders on four pages"
```

### Task 5: PR

- [ ] **Step 1: Push branch**

```bash
git push -u origin feat/politiek-visible-staleness
```

- [ ] **Step 2: Open PR** against `main` with labels `agent-authored` and `risk:low`, title `feat(politiek): visible staleness — SnapshotMarker component on four pages`. Body follows `.github/pull_request_template.md`:

Required human action: confirm the stale-state copy reads honest and not alarmist on a motion page with `fetchedAt` artificially set to 3 days ago (reviewer test in preview deploy). The warning colour token is new; WCAG AA contrast verified by `check:a11y`.

Trusted: all six deterministic CI checks + the new `check:ui` marker assertion.

- [ ] **Step 3: Enable auto-merge** with `--squash --auto` only after the reviewer has looked at the staleness copy on the preview deploy. (Per AGENTS.md, workflow and policy edits need human approval; this PR touches neither, so auto-merge after review is fine.)
