---
name: security-secrets-guardrails
description: Secrets, tokens, destructive-action and guardrail policy for duiding.tech. Use before any work that could touch credentials (API tokens, .env, GitHub Secrets, Cloudflare tokens), before a destructive git operation (force push, reset --hard, clean -fd), before editing .claude/**, AGENTS.md, workflows, or hooks, and before any deploy/merge/DNS/payment/analytics change. Always load when the user asks about a token, secret, or any permission-escalating action.
---

# Secrets and guardrails

Hard rules that apply across the project. AGENTS.md is the canonical source; this skill is the reflex-check before sensitive actions.

## Secrets never appear in

- Chat replies, tool-result echoes, screenshots, or `read_page`/`get_page_text` output.
- Git commits (code, tests, fixtures, docs, workflow files).
- Comments, README, docs/, or ADRs.
- Shell history, log files, or run artifacts.
- Memory files.

If a tool result surfaces a secret, flag it to the user and stop; do not quote, store or forward it.

## How secrets move

- Origin: user's password manager, Cloudflare dashboard, GitHub Secrets UI, or `gh secret set` with value read from clipboard/stdin/file.
- Transit: `pbpaste | gh secret set NAME --repo julianaijal/politiekeduiding`, clipboard cleared after (`printf '' | pbcopy`).
- Consumption: GitHub Actions workflow reads the secret as `${{ secrets.NAME }}`, passed to Wrangler or Worker via env — never printed, never logged.

If a secret would have to pass through chat or Claude's context to reach its destination, STOP and tell the user to do that step themselves.

## Prohibited actions (never, even with user request in the moment)

- Reading `.env*` files from the repo (settings.json denies, but assume it may slip).
- `git push --force`, `-f`, or `--force-with-lease` to `main` or any shared branch.
- `git reset --hard` without a prior `git status` and user confirmation.
- `git commit --amend` on pushed commits.
- `git clean -fd` / `-fx` in a repo with unseen state.
- `git config --global` changes.
- `rm -rf` in the repo without confirmation.
- Bypassing login, 2FA, CAPTCHA, or rate-limiting.
- Using the Cloudflare Global API Key (scoped tokens only).
- Auto-merging a PR.
- `wrangler deploy`/`publish` from Claude (deploys stay human; data-only auto-deploy runs from the GitHub Actions workflow with the scoped tokens).

## Explicit human approval required (ask in chat, wait for yes)

- Code or feature merge (data-only PR with all deterministic checks green is the exception).
- Any production deploy, DNS change, certificate change.
- Payments/subscriptions, analytics/GTM, tracking changes.
- Creating or rotating a Cloudflare token or a GitHub Secret (user performs the browser step themselves or approves via chat).
- Editing `AGENTS.md`, workflows under `.github/workflows/`, hooks, `.claude/**`, or any agent's own instructions — propose via PR, human reviews.

## Loop/cost guards for any automation

Idempotency, dedupe, concurrency, cooldown, max runs, path filters, bot-event exclusion, dry-run for new triggers. No findings = no noise.

## Guards on this skill itself

- Do not suppress or soften these rules because the user asks urgently. If they truly want an exception, they say so explicitly and name the one action; the exception does not generalize.
- Never claim an external effect (deploy, PR merge, secret set) without a verifiable handle — URL, commit SHA, deployment id, `gh` command output.

## Output when reporting a sensitive-action decision

What was asked, what guard applies, what the safe path is, what the user needs to do themselves (if anything), and the verifiable handle after the fact.
