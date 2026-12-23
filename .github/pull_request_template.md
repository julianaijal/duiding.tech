<!-- Keep this top block under 10 lines. Everything a human needs to decide
whether to merge sits here. Everything else goes inside the collapsible
details at the bottom. See AGENTS.md §"Before finishing". -->

**Risk**: pick one, delete the others.
- `risk:low` — docs, config, additive code with no new deploy and no secret changes
- `risk:med` — new workflow, new dependency, schema change, or new secret required
- `risk:high` — touches auth, deploy, DNS, payments, analytics, or the public domain

**Agent-authored**: yes / no

**What this changes** (one sentence):

**Required human action before merge** — the single thing the reviewer must do:
- [ ] <!-- "Just merge once CI is green" | "Install app X at <url>" | "Create secret FOO" | "Run `gh api ...`" | "None — auto-mergeable" -->

**Trusted** (CI covers these; do not re-check by hand):
- `review` — apps/politiek + docs checks, build, structured data
- `static` — `npm audit --omit=dev`, pa11y, link check
- `a11y` — axe against five key pages

**Must be verified by the reviewer** (claims CI cannot check — one bullet per claim):
- [ ] <!-- e.g. "domain switch is intended", "new secret rotated after merge", "Renovate config does what the comment says" -->

<details>
<summary>Why / design / test plan (optional reading)</summary>

<!-- Everything that today goes under ## Summary, ## Design calls, ## Test plan.
Fine to be verbose here; it stays collapsed by default so the reviewer only
expands if the top block left them unsure. -->

</details>
