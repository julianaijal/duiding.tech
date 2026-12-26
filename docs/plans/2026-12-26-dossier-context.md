# Dossier-context for motions — implementation plan

> *This document is thinking-in-progress, not a promise. It captures the implementation reasoning for one feature so others can see how the decision was made; a PR may contest or redirect it.*

## Why

Every motion in the TK OData belongs to a `Kamerstukdossier` — a larger
legislative or thematic container. Today our snapshot drops that link and
treats a motion as a standalone item. For the "verzamel, vergelijk, verrijk"
mission that's the wrong level: the dossier is where a reader sees the
political arc (open vs closed; how many kamerstukken live under it; which
other motions in our snapshot belong to the same dossier).

The spike proved the link is always present in the OData and comes along in
a single `$expand`. External Staatsblad coupling (Wave 3.A1 original scope)
does not survive the data density test on today's snapshot — zero regex hits
across 245 fulltexts — but dossier-context does.

## Scope

Minimum viable, one PR:

- Extend `fetch-recent-moties.mjs` to `$expand=Kamerstukdossier` and store
  `items[].dossier = { nummer, titel, afgesloten } | null`.
- New canonical page `/dossier/<nummer>/`: dossier title + status + list of
  motions in our snapshot that belong to it + link out to TK.
- Component `DossierContext.astro`: sidebar snippet on motion-detail saying
  *"Deze motie hoort bij dossier 29023: Voorzienings- en leveringszekerheid
  energie — [X andere moties uit dit dossier]"* with lopend/afgesloten state.
- Update schema-baseline, check:ui assertions, sitemap and docs state.

Deferred to later PRs (do not bundle):

- Staatsblad SRU enrichment (*"dossier X werd wet Y in Stb. 2026/345"*)
- Dossier filter in `/overzicht/`
- Dossier page with full kamerstuk timeline (we only have motions)

## Tasks

- [ ] 1. Extend `fetch-recent-moties.mjs` — add `Kamerstukdossier` to
      `$expand` and `$select`; shape `dossier` into the output item;
      regenerate snapshot. Verify one motion has the expected shape.
- [ ] 2. Add `src/lib/dossiers.mjs` — pure function `groupByDossier(items)`
      and `dossierSlug(nummer)`; unit tests.
- [ ] 3. Create `src/pages/dossier/[nummer].astro` using `getStaticPaths`
      over dossier-grouped items. Includes header, motion list, source link.
- [ ] 4. Create `src/components/DossierContext.astro` — props `dossier`
      and `siblingCount`; render in motion-detail bron-blok.
- [ ] 5. Wire `DossierContext` into `pages/moties/[nummer].astro`.
- [ ] 6. Update `check:ui` to assert the component renders on a motion
      detail and the dossier page builds with a motion list.
- [ ] 7. Update `schema-baseline.json` (3 new optional fields) and verify
      `check:data` + `check:docs` + `check:traceability` still pass.

## Review focus

- Nullability: a motion with no dossier (should be rare — verify count
  during fetch) must still render without errors; `DossierContext` returns
  empty when `dossier` is null.
- Slug safety: dossier numbers can have `Toevoeging` (like "A1" or "R1"); if
  present, `dossierSlug` must combine `Nummer + Toevoeging` so the canonical
  URL is unique. The spike only showed numeric; add fallback anyway.
- Sitemap count change: new dossier pages bump the sitemap size. The live
  smoke now compares to the built sitemap (PR #102) so this doesn't require
  a count edit.
