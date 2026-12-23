# Swarm and agent workflow in this project

Status: 17 December 2026. This document is the design and the work instruction
for agents. It is not proof that every trigger is currently active; what is
actually running now is under “Implemented now”.

## Core decision

Use exactly one agent by default. Use a swarm only when the task is genuinely
parallel/independent, requires a lot of context, or needs diverse critique. For
routine PR checks, small fixes and documentation work, one agent plus
deterministic checks is cheaper and more reliable.

A swarm is not a way to execute a vague request. One planner turns the input
into one or more task cards. Each worker gets one decision question, a small
context slice, a budget and a strict output schema. Then one writer integrates,
or nothing is written.

## What research says

- Anthropic (2025) on multi-agent research: a lead with parallel subagents works
well for broad research; subagents compress context and reduce path
dependency. Each subagent needs a goal, output format, tools and limits. Their
data: agents use roughly 4× as many tokens as a chat, multi-agent roughly 15×.
That is a cost warning, not a recommendation to always swarm. Also: no 50
subagents for simple questions; write outputs to files instead of having the
lead copy everything; evaluate on the final state. Source:
https://www.anthropic.com/research/multi-agent-research-system
- Nature Machine Intelligence (2026), “Capable language models can outgrow the
benefits of collaboration”: with fixed compute, a strong single agent is often
the more robust baseline. In that study multi-agent costs 1.4–4.7× as many
tokens and 2.6–5.8× as much latency, with small or rarely significant gains.
Above roughly 3–4 agents per fixed compute, per-agent capacity becomes too
thin; communication grows superlinearly. Source:
https://www.nature.com/articles/s42256-026-01268-y
- CodeAgents (2025) shows that multi-agent reasoning can be coded and
token-efficient, especially for clear, structured tasks. That fits checks and
processes, less so open-ended brainstorming. Source:
https://arxiv.org/html/2507.03254v1
- Brainstorming research (2024) finds a small gain from multi-model brainstorming
on some tasks, but on domain-specific topics agent contributions can be
irrelevant. Use three roles plus a synthesizer, not nine personas. Source:
https://arxiv.org/pdf/2406.06561

Practical rule: on two or three representative tasks, measure whether a swarm
beats a single agent on quality, tokens and reviewer time. If you lose that
gain, drop the swarm.

## Pattern

- Intake/intake-planner: one agent. Turn the request into one task card or several
independent cards. Do not swarm the intake itself.
- Parallel read-only workers: 2–4 for normal research/review; 5–9 only for broad,
orthogonal research with parent review.
- One writer for shared files. No parallel writes to the same files.
- Reviewer/integrator: dedupe claims, check evidence, run deterministic checks,
compare with acceptance criteria.
- Humans: merge, deploy, DNS, payment/subscription actions, analytics/GTM and
production secrets remain human-in-the-loop unless an explicit workflow with
green checks and a separate approval says otherwise.

## Task card

```text
Goal: [decision or outcome]
Non-goals: [what must not change]
Scope: [files/paths/commands]
Context: [only the slice the worker needs]
Acceptance: [observable checks/evidence]
Evidence rules: [sources, confidence, no invented facts]
Budget/stop: [max toolcalls/tokens/time; stop condition]
Output: [schema or report format]
Prohibited: [no writes/no deploy/no secrets/no scope creep]
```

Example: “must be optimal for SEO”.

- Goal: improve technical and content SEO without breaking existing content.
- Non-goals: new features, adding tracking, overwriting data.
- Scope: `apps/politiek/src/pages`, `dist`, sitemap/robots, headers.
- Acceptance: no `noindex`, canonical/Open Graph/sitemap/robots correct, build and
checks green, no regressions on detail pages.
- Commands: build, `check:ui`, `check:links`, `check:a11y`, `check:web-vitals`,
plus a targeted SEO check.
- Budget: max 20 toolcalls or 30 minutes; stop on evidence.
- Output: findings with file/line or URL, proposed diff, what was not checked.

The planner then decides whether parallel work is possible: technical SEO,
content, performance and legal/risk are partly independent but share files. Fix
scope first, then parallel read-only research, then merge.

## Roster for this project

| Role capability | Trigger | What it does | What it does not do |
|---|---|---|---|
| `intake/planner` | message/issue | Creates a task card, chooses single vs swarm, determines order | Does not change code |
| `ci-review` | PR/push | Reads diff, CI log, build, data schema, UI/a11y/links; comments blocking/non-blocking points with evidence | Merge, deploy or change code |
| `data-refresh-check` | PR `data/latest` or daily schedule | Validates snapshot, counts, date, manifest checksum, vote total; summarizes changes | Auto-merge or deploy |
| `docs-sync` | PR touching `docs/**`, `package.json`, workflows or weekly schedule | Looks for outdated claims/figures/links, proposes a minimal diff in a PR | Automatically changes guardrails/workflows/self-instructions |
| `weekly-qa` | weekly schedule/manual | Checks live pages, links, the 250-marker, a11y/performance, outdated claims; opens an issue on a problem | Auto-deploy or claim that everything is fine |
| `deploy-review` | manual after deploy or schedule | Compares live with build, smoke tests, rollback note | Blind deploy or self-tasks |
| `perf-consent` | build/CI or periodic | Web-vitals smoke; discusses analytics/consent/RUM | Installing GA4/GTM without IDs/consent/privacy |
| `triage` | issue/security/duplicate | Sorts, links to roadmap, one next action | Attributable claims or hard decisions |
| `brainstorm` | manual/requested | Three roles plus synthesizer; options with cost/risk/evidence | Consensus as evidence or 9 personas |

## Triggers and loop guards

| Trigger | Use | Default access | Noise |
|---|---|---|---|
| PR/push | review, docs-sync, data validation | read-only + comment/proposed PR | path filters, dedupe, bot-event exclusion, concurrency |
| Schedule | drift/QA/data | read-only + issue/proposed PR | cooldown, no news = no noise, max runs |
| Issue/label | triage/classification | read-only | label gating, one next step |
| Manual dispatch | deploy/refresh/review after human action | explicit permission for that action | confirm target/environment, log actor |
| File save/hook | format/lint/test/build | deterministic | fast; no LLM per keystroke |

Loop and cost guards:

- Idempotent: repeated events create no duplicate issues/PRs/commits.
- Dedupe on issue/PR/commit/path/execution ID; ignore bot events that re-trigger
the same bot.
- Concurrency per branch/workflow; cancel superseded runs only when safe.
- Cooldown/max runs for schedules; no retry storms.
- Path filters; core checks stay on code changes.
- Dry-run for new triggers; the first write/merge/deploy with human approval.
- Timeouts/budgets; security/privacy fail closed, optional QA fail open with a
clear warning.

Least privilege:

- Read-only by default; write only for the specific bot-PR/issue job.
- Secrets in GitHub Secrets/secret store, never in prompts/logs/commits.
- No broad account access to compensate for a narrow task.
- Human approval for merge, deploy, DNS, payments/subscriptions, analytics/GTM and
production secrets.

## Token efficiency

- Single agent default; swarm only for real parallelism, context overload or
diverse critique.
- Each worker gets exact paths, lines, commands and what it ignores. Not the whole
repo or whole logs.
- Work with `rg`, targeted reads, `git diff` and small outputs. Avoid broad
`ls`/`cat` and repeated exploration.
- Workers write artifacts to a scratchpad/map; the lead reads summaries, checks
and paths, not full transcripts.
- Output schema: status, summary, findings with severity/evidence/confidence,
files, proposed change, risks, not checked, next step.
- Budget and stop condition: meeting acceptance = stop; no endless toolcalls.
- Cheap model for triage/formatting, stronger model for architecture/debug.
- Measure tokens, latency, retry rate, acceptance rate and reviewer time. A
subagent summary is a self-report; verify external effects with a real handle
(URL, commit/deploy ID, check output).

## Brainstorm protocol

For product/architecture decisions:

1. Three roles: user/value, execution/operations, risk/ethics.
2. Each role gives 2–3 options with cost, risks, pros/cons and evidence.
3. One synthesizer or the human chooses. No voting as a replacement for evidence.
4. Run a pre-mortem: “why does this fail?” and what would falsify it?
5. Label hypotheses; for political/legal/privacy questions a person with that
context is needed.

Do not: nine personas, consensus as evidence, agents inventing facts, or a
brainstorm on every push.

## Documentation: generated state vs human rules

- Generated: `docs/status.json` and `docs/status.md` from checks: counts, build
pages, check results, date. Deterministic, without invented prose.
- Human-owned: `AGENTS.md`, `docs/agent-ops.md`, workflows and guardrails. A
docs-sync agent proposes minimal diffs in a PR; a human merges.
- Protect guardrails/workflows against auto-merge; a bot-PR that changes them
requires explicit review.
- Weekly drift check: compare invariants (figures, date, outdated claims, links)
and open something only if something really is stale. No findings = no noise.
- Never let an agent change its own instructions or trigger rules without a human
diff.

For this project these invariants belong in the check: 250 items, 67170 motions
in the source, 227 with one direct vote decision, 23 without, 3859 faction
rules, 254 pages, no `noindex`, sitemap/robots and the manifest checksum. The
check reads these values from the data/manifest where possible; no hard values
in prompts that go stale.

## Implemented now

- `AGENTS.md` with the core rules for agents.
- `docs/agent-swarm.md` with this design.
- `scripts/check-docs-state.mjs` plus `npm run check:docs`: checks data, manifest,
build, robots/sitemap/canonical/indexability, structured data on all 250
detail pages and writes `docs/status.json`/`.md`.
- `scripts/check-web-vitals.mjs` plus `npm run check:web-vitals`: real Chrome
smoke on `/`, `/actueel/`, `/overzicht/` and two detail pages, with
LCP/FCP/CLS/TTFB and INP where available; CI in `site-qa` and `agent-review`.
- `.github/workflows/agent-review.yml`: read-only PR/push review with build and
checks, plus a PR comment where a PR exists. No LLM and no write access to
code.
- `.github/workflows/docs-status.yml`: schedule/manual runs the docs check and
fails on drift. No auto-PR/auto-merge.

## Not implemented yet

- An LLM review via API: it wants an explicit secret/model choice and a first
human approval. The workflow is deterministic now.
- A bot that automatically opens a docs-PR and then merges it. That stays manual
until there is measurable value and loops are blocked.
- Continuous monitoring with alerts on lag/token costs. Start with weekly QA and
manual deploy review.
- Real interviews/user research; still desk-based.

## Measure and prune

For two weeks: count runs, tokens, latency, retries, acceptance and reviewer
time per trigger. Keep a trigger only if it finds something you would otherwise
have missed. Remove the rest. An agent that only confirms what CI already says
is cost, not value.