# Colofon

duiding.tech is an open-source project that collects, compares and enriches
public Dutch political data — Tweede Kamer motions, Kiesraad election
results, Staatsblad legislation, and others listed in `docs/roadmap.md` — so
that readers can see context that no single underlying source makes
visible. The full mission is in `docs/mission.md`.

## Source and methodology

The complete source code, data snapshots and automation workflows are
available in the repository. The code is licensed under AGPL-3.0-only; see
`LICENSING.md` for the full matrix (code, prose and data are each under
their own license).

Every data file under `apps/politiek/src/data/` must carry a top-level
`verifiedAt`, `fetchedAt`, or `source.verifiedAt` timestamp, enforced
weekly by `check:traceability`. On top of that invariant, pages that
present derived numbers cite the originating source URL and the snapshot
date in their bron-block, so a reader can trace any figure back to the
exact data read that produced it. The CI check guarantees the anchor
exists on every data file; the per-page citation is a project
convention, not a mechanically-enforced one.

## No endorsement

duiding.tech is independent. It is not operated by, affiliated with or
endorsed by the Tweede Kamer, any political party, any news organisation
or any government body. The Tweede Kamer data it ingests is public data
redistributed under its own terms.

## Transparency about how this site is built

A substantial part of the engineering work in this repository is produced
through AI-assisted development. The project discipline in `AGENTS.md`
requires explicit human approval for merges that touch deploy, DNS,
payments, analytics or production secrets, and for edits to `AGENTS.md`,
workflows and guardrails. The agreed exception is a data-only refresh
PR, which may auto-merge once the deterministic checks and the PR
review are green. Agent-authored pull requests carry an
`agent-authored` label and move through the same deterministic CI
checks as any other pull request. The repository's commit history, PR
trail and review comments are public; readers who want to verify how a
particular piece of the site was built can trace it there.

## Corrections

If you find a factual error on the site — a claim that doesn't match the
underlying data, a broken link to a source document, a political actor
misattributed — open an issue in the repository with the URL of the page
and what you believe is wrong. Corrections go through the same review
discipline as any other change.
