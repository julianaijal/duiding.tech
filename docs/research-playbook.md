# Research playbook: what is the best choice for the next question

Status: canonical internal guidance for the duiding.tech research work. This
doc fixes the method after the mega-swarm and red-team review. It is not a
market-validation claim.

## Core rule

Choose the research method from the decision and the evidence required, not from
what is convenient or from what a swarm can produce. A swarm can map the
territory, generate hypotheses, stress-test assumptions and organise evidence.
It cannot replace real-user consent, observation, real payment or legal advice.

Use this order of preference:

1. **Primary source / observed behaviour / real commitment** beats everything.
2. **Documented secondary source** beats inference.
3. **Inference from a swarm** is a hypothesis, not evidence.
4. **Stated preference** is weaker than observed behaviour.
5. **Real payment or a signed commitment** is stronger than survey interest.
6. **Narrow, falsifiable test** beats a broad “market” claim.
7. **Conservative label** beats confident language.

## Decision table: choose the method by the question

| Question | Best method | Minimum output | Do not use |
|---|---|---|---|
| What exists / what is the current state? | Web search + extract primary sources; official docs, filings, pricing pages, registries; check dates; use blocked-page recovery | Claim/source/date table; gaps and source failures | Search snippets as sources; stale “current” claims |
| How do people do it today? | Semi-structured interviews + contextual observation; 6–12 per segment, including negative/non-adopter cases; real last-three-instances | Workflow map, current alternatives, pain/frequency, budget owner | Swarm personas, “users say” without interviews |
| Would they pay / adopt / switch? | Paid pilot, pre-commitment/LOI, real checkout where lawful; price/feature choice test; switch test | Conversion, renewal/continuation, ARPU, churn reasons, budget owner | “Would you pay?” surveys alone; waitlist signups |
| Can we build it affordably / at what cost? | Primary docs + live queries + a small measurement pilot; cost model with assumptions | Data/API limits, OCR/search/alert/LLM costs, hosting/egress, failure modes | Invented vendor prices; assuming list prices are quotes |
| Is it already solved? | Competitor audit with primary sources, dedup, material-change tracking, coverage/quality checks | Competitor table, material changes, gaps, differentiation hypotheses | Treating vendor claims as independent audits |
| Is it legal/accessible/compliant? | Authoritative legal texts + counsel review; DPIA/accessibility/security review | Scope-specific opinions, data map, DPIA, WCAG evidence, procurement readiness | A desk mapping presented as legal advice |
| Is the market big enough? | Bottom-up TAM/SAM/SOM with explicit assumptions; segment/budget data; paid pilot signals | Transparent model, sensitivity ranges, what would change the conclusion | Multiplying data counts by assumed reach and calling it demand |
| Many segments / broad coverage | Mega-swarm for hypotheses and segmentation, then real interviews/observation | Digest with evidence classes and red-team audit | Letting workers write the final brief; treating “all agents say” as customer evidence |
| Users unavailable | Desk-based only; label; do not claim validation; consider a weak fake-door/landing test only as message/channel screening | Hypothesis brief with explicit limits | Calling it market validation or using it for fundraising/investment |

## Evidence classes

Use these labels consistently in every artifact:

- **Documented:** primary/official source opened and read; claim matches the page.
- **Vendor claim:** product/funding/usage claim from the operator, not independently audited.
- **Self-reported:** developer/user-reported usage; often time-ambiguous and human/AI-mixed.
- **Inference:** reasoned from public sources; not observed.
- **Unknown / no source found:** do not fill the gap with a plausible number.
- **Simulation/desk-based:** a hypothesis or scenario, not real-user evidence.

For every load-bearing claim, record: claim, source URL/page, what was read
(snippet/partial/full), date, and confidence. A search snippet is not a source;
open the page. If a page is blocked, record the coverage gap and use an archive
only with its snapshot date/age clearly labelled.

## Swarm rules

Use a swarm when the problem has several independent facets and you need breadth,
hypothesis generation or adversarial review. Do not use it for one question, for
consent/contact with real users, or as a substitute for a paid pilot.

- Frame the decision, audience, depth and constraints first.
- Partition into independent subquestions; assign boundaries, not a general topic.
- 3–6 workers for a brief is usually enough. A 10-agent mega-swarm is for broad
  coverage or red-teaming, not for stacking overlapping questions.
- Give each worker one role, an evidence brief, the interview/test guide, an
  output schema and the prohibition on inventing facts.
- Workers report; the parent synthesises. Do not let workers write the final
  brief or impose their own structure.
- Use report-scoped ledgers or have workers return URLs; register sources centrally.
- Dedupe by claim, not by agent; separate independent corroboration from repeats.
- Read the full output where a detail is load-bearing; a subagent summary is a
  lead, not proof.
- Run a red-team pass: alternative explanations, hidden assumptions,
  survivorship/network bias, missing negative evidence, contradictions, and
  what would falsify the thesis.
- Label outputs: documented, vendor claim, self-reported, inference, unknown, or
  simulation/desk-based.
- Never fabricate quotes, users, usage, prices or consent; never impersonate real
  people. Do not present swarm output as customer research.

## What is always the best choice

- **Observed behaviour over stated preference.** Ask what happened last time,
  not what they would do.
- **Real commitment over interest.** A deposit, signed pilot/LOI, paid account
  or renewal is stronger than a survey answer or waitlist.
- **A narrow test over a broad thesis.** “X of Y target professionals track a
  named dossier weekly and would pay Z for lifecycle alerts” is testable;
  “the market is strong” is not.
- **Primary sources over summaries.** For law, prices, API limits and counts,
  open the primary page and record what was read.
- **Conservative confidence over false precision.** “Unknown” is a valid result;
  a fake point estimate is not.
- **A red-team pass before a recommendation.** Ask what would prove you wrong.
- **A parent-owned synthesis.** Workers produce fragments/leads; the parent owns
  the final structure and caveats.
- **One decision at a time.** Research should change a specific choice (build,
  narrow, pivot, stop, partner), not produce a literature dump.

## Project-specific defaults

For this project:

1. **Facts, prices, competitors, legal/technical constraints:** desk research
   with primary sources and a dated source table. The mega-swarm report is useful
   for breadth; the red-team corrections are binding.
2. **Workflow and current alternatives:** R1 interviews + R2 contextual
   observation with real users. Use `docs/validation-plan-r1-r2.md`; 8–12
   policy/advocacy staff, 4–6 observations, including negative cases.
3. **Willingness to pay/adoption:** paid pre-commitment/pilot and renewal
   observation; stated price interest is only directional. Do not accept an
   unpaid “pilot” as budget ownership.
4. **Technical/data:** primary API docs + live queries + a 1,000–5,000 document
   pilot; measure OCR quality, indexing, latency, cost and failure modes.
5. **Market size:** bottom-up TAM/SAM/SOM with explicit assumptions and ranges;
   not a single number. Separate data supply from user demand.
6. **Legal/accessibility:** desk mapping for scoping, then counsel/DPIA/accessibility
   review before launch. Do not treat a general legal note as advice.
7. **If real users are unavailable:** keep the output desk-based, state the
   residual uncertainty, and do not use it as 100% validation or as investment/
   fundraising proof.

## Pre-publication checklist

- [ ] Every load-bearing claim has a source/page and was opened, not just a snippet.
- [ ] Evidence class is labelled; vendor/self-reported claims are not presented as audited.
- [ ] Dates, definitions and scope travel with every figure; stale/ambiguous numbers are corrected.
- [ ] Negative evidence and contradictions are included, not smoothed over.
- [ ] The recommendation is falsifiable and tied to a decision.
- [ ] The report says what was not simulated and what would change the conclusion.
- [ ] If real users were not used, the artifact says “desk-based”, not “validated”.
- [ ] Swarm output is synthesised by the parent; no worker wrote the final brief.
