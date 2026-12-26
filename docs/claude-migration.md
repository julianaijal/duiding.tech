# Claude migration

> **Version:** 2 — revised 2026-12-23 (replaces the earlier draft)
> **Owner:** Julian. Review when a new agent role is added, the Claude Code harness ships a feature that changes how settings/skills work, or after each quarterly review.
> **Scope:** how Claude Code is configured for this project — settings, skills, and when to escalate. The canonical agent policy is **`AGENTS.md`**; this doc covers only Claude-specific setup on top of that.
> **No secrets in this doc.** If Claude needs a token, it stops and points to the secret store.

## What this document is not

- Not a duplicate of `AGENTS.md`. Working method, defaults, branches, data/deploy rules and the "what not to do" list live there. This doc does not restate them.
- Not a snapshot of project status. For "what's live now", "what tests passed on which date", read `docs/status.json` / `docs/status.md` (generated) and `docs/roadmap.md` (thinking-in-public).
- Not the agent/role inventory. That lives in `docs/agent-swarm.md` and `docs/agent-ops.md`.

## 1. What is installed

Under `.claude/` in the repo:

- `.claude/settings.json` — permissions allowlist/denylist for safe-by-default Bash and read operations. See "Settings" below.
- `.claude/skills/*.md` — four project-specific skills:
  - `odata-live-poll` — top-250 OData poll contract, idempotency, checkpoint-after-write, lag vs heartbeat.
  - `cloudflare-deploy-route-a` — account/tokens, MCP 403 behaviour, build-on-change, rollback.
  - `data-refresh-validate` — manifest/checksum authority, data-only deploy exception, checks to run.
  - `security-secrets-guardrails` — reflex-check before any sensitive action.

Not installed (intentionally):

- **No `CLAUDE.md`.** Claude Code auto-loads `AGENTS.md`, which is the canonical policy. A separate `CLAUDE.md` would duplicate it and drift.
- **No `.claude/rules/`.** Same reason; `AGENTS.md` is the single source.
- **No `.claude/agents/` role files.** Project default is "one agent", with swarm only on triggers in `docs/agent-swarm.md`. Pre-creating ten role stubs invites the opposite practice; add a role file only when a workflow truly needs it.
- **No hooks.** Deterministic checks (`check:data`, `check:docs`, `check:links`, etc.) are deliberately manual per `AGENTS.md` ("Deterministic checks first"). A pre/post-commit hook that runs them in the background removes the human moment where the report is read. Revisit if a specific class of mistake keeps recurring.

## 2. Settings

Current `.claude/settings.json` scope:

- **Allow** (no prompt): read-only git (`status`, `diff`, `log`, `branch`, `show`, `fetch`, `remote -v`, `stash list`), the project's `check:*`/`test:*`/dry-run scripts, read-only `gh` (`pr view/list/diff/status/checks`, `run list/view`, `secret list`, `workflow list/view`, `api`), `ls`, `pwd`, `find`, `rg`, `which`, `node --version`, `npm --version`.
- **Deny** (always blocked): reading `.env*`, reading `.claude/settings.local.json`, `git push --force` / `-f` / `--force-with-lease`, `git config --global`, `git commit --amend`, `git reset --hard`, `git clean -fd` / `-fx`, `rm -rf`, `gh pr merge`, `gh workflow run`, `wrangler deploy/publish`.
- **Ask** (default for everything else): write-to-repo, commit, push, PR creation, secret-set, data-fetch, syncfeed-commit, bootstrap-commit, odata-sync-commit, etc.

Rationale: the allowlist covers the dozen calls that come up every session and are safely reversible; the denylist covers the destructive and oversight-breaking operations even if a mistake is made; everything in between stays visible for a human yes/no.

**Writing `settings.json` is not something Claude does itself.** The Claude Code sandbox classifier blocks it as "undermining oversight" — a sensible guard, because a model that can edit its own permissions can expand them. Updates to `settings.json` happen via human-reviewed PR, applied by the user.

### Personal overrides: `.claude/settings.local.json`

For personal permissions that should not be checked into the repo (an experimental tool the project doesn't use, an extra allowlist entry for the owner's own workflow), use `.claude/settings.local.json`. It is gitignored by the Claude Code convention and overrides the project-level `settings.json`. Starter template to copy manually:

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "allow": [],
    "deny": []
  }
}
```

Add personal `allow` entries here (e.g. `Bash(docker:*)`, `Bash(wrangler tail:*)`, additional `gh` subcommands) without exposing them to collaborators or CI. The classifier blocks Claude from writing this file for the same oversight reason as the project `settings.json`; apply edits manually.

Proposed initial content (copy to `.claude/settings.json` manually):

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "allow": [
      "Bash(git status)",
      "Bash(git status:*)",
      "Bash(git diff:*)",
      "Bash(git log:*)",
      "Bash(git branch:*)",
      "Bash(git show:*)",
      "Bash(git fetch:*)",
      "Bash(git remote -v)",
      "Bash(git stash list)",
      "Bash(npm --prefix apps/politiek run build)",
      "Bash(npm --prefix apps/politiek run check:*)",
      "Bash(npm --prefix apps/politiek run test:*)",
      "Bash(npm --prefix apps/politiek run syncfeed:dry-run)",
      "Bash(npm --prefix apps/politiek run syncfeed:db:dry-run)",
      "Bash(npm --prefix apps/politiek run odata-sync:dry-run)",
      "Bash(gh pr view:*)",
      "Bash(gh pr list:*)",
      "Bash(gh pr diff:*)",
      "Bash(gh pr status)",
      "Bash(gh pr checks:*)",
      "Bash(gh run list:*)",
      "Bash(gh run view:*)",
      "Bash(gh secret list:*)",
      "Bash(gh workflow list:*)",
      "Bash(gh workflow view:*)",
      "Bash(gh api:*)",
      "Bash(ls:*)",
      "Bash(pwd)",
      "Bash(which:*)",
      "Bash(node --version)",
      "Bash(npm --version)",
      "Bash(find:*)",
      "Bash(rg:*)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(apps/politiek/.env)",
      "Read(apps/politiek/.env.*)",
      "Read(./.claude/settings.local.json)",
      "Bash(git push --force:*)",
      "Bash(git push -f:*)",
      "Bash(git push --force-with-lease:*)",
      "Bash(git config --global:*)",
      "Bash(git commit --amend:*)",
      "Bash(git reset --hard:*)",
      "Bash(git clean -fd:*)",
      "Bash(git clean -fx:*)",
      "Bash(rm -rf:*)",
      "Bash(gh pr merge:*)",
      "Bash(gh workflow run:*)",
      "Bash(wrangler deploy:*)",
      "Bash(wrangler publish:*)"
    ]
  }
}
```

## 3. Project-specific skills

A skill is a short markdown file with a `description` that fires when its triggers appear in the task. The four installed skills cover knowledge Claude cannot derive from reading the code alone — API contracts, soft-delete semantics, cost ceilings, the "data-only deploy after checks" exception, the authority of the manifest over hardcoded counts, the chain-of-custody for secrets.

Each skill ends with a "Guards" and an "Output when reporting" section so a session using it produces a verifiable, bounded result.

Add a new project skill when:

- A convention keeps biting across sessions (e.g. hardcoded 250 → should read manifest).
- A workflow has a non-obvious invariant that cannot be inferred from the code (e.g. checkpoint-after-write, not before).
- A cost/limit ceiling applies that is not in the code (e.g. 500 Pages builds/month).

Do NOT add a skill for behaviour that `AGENTS.md` already covers, or for one-off reminders — update `AGENTS.md` or write a doc-comment on the code instead.

## 4. Reserved for later

Items that may become worth doing once the trigger appears:

- **`.claude/agents/data-ingest.md`** — a read-only data-ingest agent profile, iff route phase 2 produces a recurring class of ingest research that is worth isolating from the implementer context. Default: one agent, no extra profile.
- **`.claude/agents/deploy.md`** — a deploy agent with a stricter toolset, iff deploys become frequent enough that the human toggle feels like friction.
- **Hooks** (PostToolUse running a check after file writes, PreToolUse blocking a secret in a diff) — iff a specific mistake repeats. Not preemptively.
- **MCP permission tightening** — the Cloudflare MCP currently reads the account; a scoped read-only profile per task class could reduce the chance of a misdirected call. Only if the current setup produces a problem.

Adding any of these is itself a Claude-config change: branch, human PR, no auto-edit.

## 5. Escalation path (when a session is stuck)

If a Claude session cannot make progress:

1. Check the four project skills fired when relevant; if not, refine the skill description.
2. Check the request against `AGENTS.md` — the session may be trying something a guard correctly blocks.
3. For a stuck tool call: attempt one safer path (per the error's "safer method" hint), then stop and surface the block to the user.
4. Never bypass the auto-mode classifier by moving work to a different file path; the classifier catches intent, not just paths.

## 6. Revert

To remove the Claude-specific setup entirely:

```
rm -r .claude/
```

`AGENTS.md` remains the authoritative source; the project continues to work. If a session had come to rely on a skill, it will fall back to deriving the knowledge from `AGENTS.md` and the code — slower, but functional.

## 7. Success criteria for this setup

- Project skills fire on their triggers (observable: the session invokes them before searching the code).
- Common safe commands no longer prompt (observable: fewer permission dialogues per session).
- `settings.json` changes only via PR; `.claude/**` never edited by the model directly.
- `AGENTS.md` remains the single source for working method and guardrails — no drift into `.claude/`.
- No regression: a session can still complete the same tasks it could before this setup. If a task becomes harder because of an added skill or a tighter deny, revisit the skill/deny.

Review quarterly. Remove skills that have not been invoked in a quarter and whose absence would not change outcomes; add a skill only when a recurring failure or costly mistake justifies it.
