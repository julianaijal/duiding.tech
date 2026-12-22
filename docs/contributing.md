# Contributing and conventions

## Branches

- `feat/<subject>-short-description` for new functionality
- `fix/<subject>-short-description` for corrections
- `docs/...` for documentation
- `chore/...` for maintenance and configuration

Use the app as scope where applicable, e.g. `feat/politiek-tekstopsommen-toevoegen`.

## Commits

Use Conventional Commits: `type(scope): description`.

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `build`, `ci`.

Examples:

- `docs(adr): record the domain and repo structure`
- `feat(politiek): add filtering by date`
- `fix(politiek): correct a motion's wrong date`

Write the description in English, with Dutch user-facing text where needed;
keep it consistent. Explain why in the body, not only what.

### Atomic commits

One commit = one reason. No combination of a fix, a new feature and
dependency updates in the same commit. Tests and docs may go with the
change they cover; a standalone test or documentation is its own commit.
When in doubt: split smaller. If a commit is already pushed and must be
split, history rewrite/force-push only with explicit approval.

## Pull requests

- Small and focused; one reason per PR.
- Link an issue if there is one.
- Describe what and why, how to test, and add screenshots for UI changes.
- Update docs when behaviour or architecture changes.
- No sensitive data in commits: no subscribers, tokens or personal data.
- Keep PRs as small as possible; do large refactors separately.

## Review

- One approval is usually enough for small changes; infra, data and security may need more.
- Review for correctness, readability, testability, documentation and privacy/security.
- If in doubt about data: check the source and limitations, don't fill in.

## Settings and secrets

- Formatting, linting and tests are set up with the first app; this document is the convention until then.
- Secrets via GitHub Actions or Cloudflare; never commit.
- Licence: see `LICENSING.md`. Code MIT; original writing CC BY 4.0; Tweede Kamer data and snapshot CC0 1.0. Change the scope only deliberately and with a separate commit.

## Language

Documentation is in English. Code and commit types in English or per the app's existing convention; keep it consistent within an app.