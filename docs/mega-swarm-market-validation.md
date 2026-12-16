# Mega-swarm market validation simulation: Dutch parliamentary motions

Status: desk-based simulation, not market validation. No real users were
interviewed, observed, surveyed or asked to pay. This report aggregates a 10-agent
swarm (2026-12-16) and a red-team audit. It identifies a plausible niche and
the evidence needed, but it cannot establish willingness to pay, adoption,
switching, budget ownership or retention.

**Bottom line: low confidence (about 0.25) that the thesis "a focused motions
overview/alerts product has strong, actionable demand sufficient to justify a
build" is correct.** There is moderate evidence that some organisations pay for
broad political monitoring, and free alternatives are strong. But the
motion-specific product evidence is weak: MotieRadar updates quarterly and
MotieAlert is pre-launch; Metis, 1848 and Polpo already sell broad monitoring;
Haagse Feiten offers a free full archive; BesluitBron offers free AI search.
There is no validated Dutch price, segment sizing, budget data, conversion,
churn or user interview. The market may be a viable niche/public-interest
model, not a mass-market startup.

## What the swarm did

- Four segment digests: lobbyists/NGOs, journalists/newsrooms, civil servants/
  committee/faction staff, researchers/civic-tech.
- Pricing/business-model and unit-economics scan.
- Competitor/adjacent-market map.
- Legal/regulatory/accessibility/procurement scan.
- Technical/data/cost/security scan.
- Red-team/falsification audit.
- Validation protocol and scorecard.

The swarm used public sources, vendor pages, official documentation, funding
records and competitor pages. It did not contact users. Vendor claims were not
treated as independent audits. Search snippets were not treated as sources;
load-bearing claims should be checked against the primary page.

## Cross-segment consensus

1. The product's job is filtering, triage and dossier workflow, not another
   document search. The raw material is broad and fragmented; the value is
   turning it into decision-relevant signals.
2. The useful unit is a dossier/case: motion, amendment, question/letter,
   committee agenda, vote, cabinet response, toezegging, execution evidence,
   deadline, owner and status.
3. Alerts are the bottleneck. About 4,440 motions in 2025, 728,947 documents and
   1,030,560 votes make per-event alerting unusable. Exception-based, role-based
   alerts with digests, quiet periods and escalation are more plausible than a
   firehose.
4. Trust/provenance is core: official source, document identifiers, version/update
   timestamps, OCR vs original, provisional vs final, coverage limits and "no
   result is not no document".
5. Data coverage has structural gaps: Tweede Kamer only (no Eerste Kamer),
   neartime not realtime, incomplete history before 2008/2013/2021/2022, no full
   attendance data, and no documented end-to-end execution tracker. OCR/scan
   quality and document text are not in the API.
6. Willingness to pay is strongest for large corporates/lobby firms, weaker for
   NGOs/small teams, and unproven for journalists. Researchers expect free/low
   cost; public-sector buyers are slow and procurement-bound. There is no
   validated Dutch motions price.
7. Raw government data is commoditised. Paid value sits in curation, alert
   precision, dossier assembly, interpretation, integration and support.
8. Sustainability is mixed: grants/donations/membership can fund a free core, but
   OpenTK is one-man/single-machine, Politwoops ended after a platform change,
   and mySociety's income fell 15%. Plan a mixed model, multiple maintainers and
   reserves.

## Segment findings

### Lobbyists, public-affairs professionals and NGOs

- Workflow need is real: early warning, triage, prepare, track and coordinate.
- Current practice is a manual patchwork of official sources, Google Alerts/RSS
  and, for larger budgets, Polpo, Metis, Quorum/FiscalNote or consultancy.
- Quiet periods often weekly; active legislative/budget/election periods daily
  or real-time for targeted items.
- Large corporates/lobby firms can plausibly justify low-hundreds-of-euros-per-
  month monitoring; NGOs/small teams may prefer free/open tools, shared or
  co-funded access, or project consultancy.
- The Dutch lobbying register is voluntary, access-based since 2012, and does
  not record legislative topic or budget; there is no Senate equivalent.
- Gaps: no segment sizing, budget, usage or satisfaction data; no Polpo price or
  independent benchmark; no measured alert-frequency preferences; no switching
  or WTP evidence.

### Journalists and small newsrooms

- Verification-first is likely the differentiator: versioned documents, update
  timestamps, direct PDF/Kamer links, faction vote totals with seats,
  reproducible exports and clear caveats.
- Near-time metadata can precede final documents or votes; alerting too early
  risks premature or wrong claims.
- Debat Direct and OpenTK already provide free alert surfaces; BesluitBron offers
  free AI document search; MotieRadar/MotieAlert cover votes and party behaviour.
- No documented CMS/headless export or newsroom-specific pricing; bulk export
  exists in BesluitBron but not a full newsroom workflow.
- Public subsidy exists for free reference infrastructure (Parlement.com:
  EUR 400k/year in 2023, EUR 200k/year for 2026-2027), but that is not an alerts
  service.
- Pricing evidence is mostly other buyers: Metis EUR 249/549 per month for
  5/10 users; Polyfact US$219/649 for 3/unlimited seats. These are not
  newsroom motion-alert products.
- Gaps: no Eerste Kamer data, no full-text search via API, incomplete history,
  no attendance data, no documented motion-outcome/response workflow, and no
  evidence of newsroom willingness/ability to pay. 6-10 real journalist/newsroom
  interviews are needed.

### Civil servants, faction/committee staff and Kamerstuk/registration support

- The annual rappel is the main governance rhythm: late-September call, 1 July
  rappel date, mid-November responses, December/January committee status
  decisions, publication in the budget dossier.
- Status and deadline changes are deliberative and formally ratified: the
  ministry/ambtelijk memo proposes, the committee decides. Adoption is a request
  to the cabinet, not execution. Suspended motions lapse after 12 weeks in the
  Tweede Kamer (6 months in the Eerste Kamer) if not voted.
- Scale: 4,440 motions in 2025 (peak 5,010 in 2022), 728,947 documents,
  1,030,560 votes, 1,577 toezeggingen awaiting handling, 200-250 open question
  sets; one committee rappel had 27 toezeggingen and 4 motions. The official
  portal has no full attendance data; only planned/quorum/speaker-level data.
- No documented end-to-end execution tracker; rappel pages are snapshots.
- Public funding: BZK Innovation Budget 2026 was EUR 3m, 15 awarded, with 25%/40%
  co-funding and a 1 July-1 November window; projects run to 1 September 2027;
  next round opens 1 March 2027. GDI 2026 is about 75% maintenance, 23%
  renewal/development and 2% innovation, with a EUR 7.1m innovation allocation.
  ETM received EUR 2m for technical foundation/sustainable management. OSPOs are
  being set up centrally.
- Gaps: no attendance data, no unified status semantics, no public end-to-end
  execution tracker, no cross-chamber integration, no user research on alert
  thresholds/workload/trust, GDPR/parliamentary confidentiality review needed.

### Researchers/academia and civic-tech maintainers

- The official API layer is mature and keyless, but reproducibility is the
  weakest link: no official snapshots/checksums/manifests; only the latest
  DocumentVersie file is downloadable; draft/final documents can share an
  identifier; 250-row caps; timestamp skew; v4 retired/v5 renames.
- Research data is often extracted, curated and republished with papers, DOIs
  and licences: ParlaMint, TWIN4DEM, PoliticalMashup, Popping and Poppe show
  real reuse, but the ecosystem is fragmented across repositories, formats and
  funding cycles.
- Funding and maintenance are project/mission-based, not product-based: NWO,
  CLARIN, Horizon Europe, Open Government partnerships and Open State Foundation
  grants; many tools are volunteer or small commercial efforts.
- Alert needs are real but mostly document/activity-driven; precise vote-result
  alerts and alert-fatigue metrics are thinner.
- Gaps: no official bulk snapshot, checksum manifest, data-dictionary version
  pin or SLA/uptime publication; versioning is partial; no transparent evidence
  of researcher usage/tool maintenance budgets/independent accuracy audits;
  no pricing/funding data.

## Pricing and business models

Published anchors (verify current terms before use):

| Product/operator | Model | Pricing | Notes |
|---|---|---|---|
| 1848 | Freemium SaaS + consulting/forecasting/lobbying | Free Basis; Pro from EUR 100/month; 30-day trial | Broad national/EU monitoring; commercial advocacy angle |
| Haagse Feiten | Freemium SaaS, no interpretation | Free Basic with archive to 1995; Premium from EUR 1,200/year; Teamwork EUR 360/year; corporate/newsletter bundles on request | 14-day/2-week trial; terms say no uptime guarantee, no data export, auto-renewal/notice rules |
| Metis | Commercial SaaS with expert interpretation | Free 7-day demo; from EUR 249/month (5 users), EUR 549/month (10), excl. VAT | AI plus human duiding; Metis Echo transcripts; custom add-ons |
| Polpo | Commercial SaaS, all-in packages | Not published; one-month free trial | Broad TK/EK/rijksoverheid/EU/local/media; public-sector use; acquired by CNBB in late 2026 |
| MotieRadar | Freemium analysis/export/publishing | Free; Pro EUR 5.99/month; Publishers EUR 19/month; Publishers Pro EUR 49/month incl. VAT | Data updated quarterly; no real-time alerting evidence |
| MotieAlert | Freemium newsletter/party comparison/export | Free; Plus EUR 1/month; Pro EUR 5/month incl. VAT; annual upfront | "Binnenkort live"; no public evidence of real-time alerts |
| TheyWorkForYou / mySociety | Free public-service site + donations/grants/commercial subsidiary | Free site; API from GBP 20/month; 50% charitable discount | 2025/26 group income GBP 2.223m, down 15%; SocietyWorks 47% of income |
| LobbyControl | NGO membership/donation/research | EUR 8.50/month standard, from EUR 2.50 reduced | 2025 budget EUR 2,237,994; 8,590 members; membership EUR 1,102,476; donations EUR 791,167; foundations EUR 230,000; Schöpflin EUR 160,000; Olin EUR 70,000; inheritances EUR 55,000; tours EUR 47,501; other EUR 11,850 |
| OpenTK | Free/open-source one-man index | Free; no public funding page found | No SLA/support/continuity plan |
| BesluitBron | Free foundation service + optional donations + open source | Free; donations EUR 10/25/50/100/250 one-off | 19.7m documents/7 sources; 60 weighted units/minute; EUPL-1.2; self-host on request |

Business models:

1. **Free core + paid organisation Pro** is the highest-fit model. Free search/archive/alerts
   for citizens/journalists/NGOs/researchers; paid teams for dossiers, alerts,
   exports, admin, interpretation or priority support. Risk: free users never
   convert; free archive may be the whole product.
2. **Donations/membership** can fund mission/credibility but is modest and
   fatigue-prone. LobbyControl's 8,590 members and EUR 2.24m budget are a mature
   specific NGO, not a transferable startup assumption.
3. **Grants/philanthropy** suit pilots and open-source maintenance; often
   earmarked, cyclical and competitive. Innovation Budget/Innovation Scheme
   eligibility is fact-specific; a direct startup may be ineligible.
4. **Sponsorship/institutional/procurement** is possible but slow; sponsorship by
   parties/lobbying firms creates conflict. Procurement favours free/open
   options and adds security/accessibility/audit burdens.
5. **Curated data/API/consultancy/advocacy** can be high-revenue but high
   conflict risk. Sell curation, uptime, support, custom queries or advisory,
   not raw CC0 source.

Realistic price ladder, from public anchors: consumer/prosumer about EUR 6-9
(MotieRadar/MotieAlert); professional individual/small team about EUR 99-249;
organisations about EUR 1,200-3,600/year or EUR 100-549/month; enterprise/quote
above that. A new product must name its segment and job; a single price cannot
cover all.

## Competitor landscape and possible whitespace

- Free civic infrastructure: OpenTK, BesluitBron, official Kamer search/Debat
  Direct, MotieRadar/MotieAlert free tiers, Haagse Feiten free Basic archive.
- Paid professional monitoring: Metis (AI + expert interpretation),
  1848 (monitoring + reports/lobbying), Polpo (broad all-in), Haagse Feiten
  (archive/team), ANP (media/political monitor).
- Motie-specific products validate analysis/export/publishing, not real-time
  alerting: MotieRadar updates quarterly; MotieAlert is pre-launch.
- Possible whitespace (hypothesis, not proven): an outcome/follow-up layer
  (motion adopted/rejected, amendment, promise open/closed, budget line,
  related municipal decision) in one alert stream across national/local/EU
  sources; published coverage/latency/gap metrics; nonprofit/public-interest
  pricing; MCP/API-first structured data with citations; parliamentary-cycle
  intelligence; editorial/publisher tooling.
- Red-team warning: these are hypotheses. Metis/1848/Polpo already sell broad
  monitoring, alerts and interpretation; a motions-only product must beat them
  on a narrower, better or cheaper workflow. The lifecycle/execution gap is a
  hypothesis, not validated demand.

## Legal, technical and operational constraints

- **Licensing**: TK data is CC0 1.0 by default; MP portraits are CC BY-NC 4.0;
  faction logos have separate conditions; Auteurswet Arts. 11/15b and 15a/25
  matter; Databankenwet database rights may survive CC0; Kamer disclaimers
  exclude liability/endorsement; logos/trademarks need care. CC0 does not cover
  every asset.
- **GDPR/AVG**: accounts, alert preferences, logs and user content are personal
  data. Need lawful basis, minimisation, retention, security, DPAs, transfer
  safeguards, data-subject rights. Political opinions/party membership can be
  special-category; systematic monitoring/profiling may need a DPIA. Public
  availability is not consent.
- **Accessibility**: EAA applies from 28 June 2025 to listed consumer services
  including e-commerce; microenterprises are exempt; public-sector sites/apps
  are covered by BDTO/Directive 2016/2102. WCAG 2.1 AA/EN 301 549 is the right
  baseline. Verify whether a paid B2B SaaS is consumer e-commerce.
- **Liability/defamation/editorial risk**: do not inherit the Kamer's no-liability
  position; selection/framing/aggregation/labels/predictions can create risk.
  Need disclaimers, source links, correction policy, evidence/claim log,
  review path, insurance where appropriate.
- **API dependence**: keyless but no SLA; may throttle by IP, change schema,
  add/remove data; v4 retired 1 October 2026, v5 renamed fields; 250-row cap;
  SyncFeed soft deletes/resume; no official snapshot/checksum/SLA. Need caching,
  tolerant ingestion, schema tests, full-rebuild fallback, visible gaps.
- **Technical**: ingestion/OCR is the bottleneck; search can use SQLite FTS5 for
  a first version; Meilisearch/Typesense if facets/relevance matter; OpenSearch
  usually overkill. Alerts/email are cheap at list prices but deliverability,
  support and quota/abuse control matter. LLM summaries are optional and can
  dominate cost/hallucination risk; defer free-form chat, use citation-first
  summarise/compare, treat retrieved text as untrusted. Storage is cheap; egress
  and processing are cost centers. Cloudflare free limits are not a plan for
  heavy ingestion/chat.
- **Sustainability**: mixed funding; multiple maintainers; documented owner/SLAs;
  migration/exit plan; do not rely on one maintainer or one API. Key-person and
  funding risks are high.

## Red-team audit and corrections

The red team rated confidence at **0.25** for the strong-demand thesis. Its
strongest counterarguments:

1. Paid alerting is already served by broad premium products; a motions-only
   product must beat Metis/1848/Polpo on precision, price and workflow.
2. MotieRadar and MotieAlert do not validate real-time alerting: MotieRadar is
   quarterly; MotieAlert is pre-launch and paid tiers are newsletter/party
   comparison/export.
3. Free alternatives are strong: OpenTK, MotieRadar free, MotieAlert free,
   Haagse Feiten free Basic, BesluitBron free AI search. The "free depth
   underserved" gap is overstated.
4. The desk digest is synthetic inference, not primary research; "all four say"
   and "observed workflow" language overstates validation.
5. Usage claims are self-reported/time-ambiguous and mix human/AI traffic; they
   validate a niche, not a market size.
6. Willingness to pay is inferred, not measured; broad-monitoring demand is not
   product-specific WTP.
7. The market may be too small for a venture; it may be niche/public-interest.
8. The lifecycle/execution gap is a hypothesis, not validated need.
9. Full-text/Eerste Kamer are API/scope issues, not clean market gaps.
10. The source base is network-biased; the real competitive set is broader and
    includes failed/abandoned products and non-digital workflows.
11. Sustainability comparables are not benchmarks for a small startup.
12. The thesis is too broad to falsify; define a wedge, segment, price,
    frequency and kill threshold.

Key corrections to earlier artifacts:

- MotieAlert: 66,806 motions since 2005 and 798,163 party votes, not 4.6m/55.5m;
  "binnenkort live"; Plus EUR 1/month, Pro EUR 5/month; paid tiers are
  newsletter/party comparison/export.
- MotieRadar: 67,065 motions and 53,638 with vote results; data updated
  quarterly; no real-time alerting.
- Metis is a direct competitor at from EUR 249/549 per month with daily alerts,
  AI monitoring and expert interpretation; it was omitted from the earlier
  alternatives.
- Haagse Feiten free Basic includes an unlimited full archive; the free-depth
  gap is overstated.
- BesluitBron provides free AI document search over 6.6m official publications,
  including TK papers; the full-text gap is overstated.
- OpenTK's Jan 2025 figure is 400+ accounts/about 1,000 monitors; the creator
  slide's 8,000 WAU/1,700 monitors/100k queries/day is self-reported, undated
  and includes AI bulk traffic.
- LobbyControl's 2025 full budget is EUR 2,237,994 with the components above;
  the earlier note's 2024 components were inconsistent (they summed to
  EUR 2.173m, not EUR 2.056m).
- The 1,577 toezeggingen backlog likely comes from a 2019 letter and is not a
  current 2026 count; open Toezeggingenregistratie data starts 1 September 2022.
- The desk digest's "all four say"/"observed workflow" language contradicts its
  own statement that no users were interviewed; use "desk synthesis" instead.
- No "all four say" without interviews; no usage claim without analytics.

## Validation protocol and scorecard

Minimum real evidence before a build/pricing commitment:

- R1 Problem/alternatives/buyer interviews: 36-54 total, with 2-4 negative cases
  per segment; last three real instances, current tools, triggers, decision/
  action, budget owner/route. Do not recruit mainly from followers/political
  forums; include low-interest/non-adopters.
- R2 Contextual task observation: 10-15 sessions with realistic tasks; measure
  time, errors, comprehension, trust and action intent.
- R3 Alert soak pilot: 150-300 opted-in users across at least two segments,
  4-8 weeks, two frequency/format arms; measure activation, D7-D56 retention,
  alert readers, click/action, false alarms, unsubscribes/complaints, fatigue.
- R4 Price/choice + real checkout/paid pilot: 250-400 choice responses, then
  120-250 checkout/pilot attempts across price cells; include nonprofit/public-
  interest tier; measure conversion, ARPU, refunds, 8-week renewal.
- R5 Paid pilot/renewal: 20-40 paying consumer accounts or 3-5 organizational
  paid pilots with named budget owner; 8-12 weeks; renewal/expansion, CAC
  payback, support cost, churn reasons.
- R6 Switch test: 10-20 current/lapsed competitor users; 2-4 weeks; measure
  displacement, import/settings, retention, reasons to stay/leave.
- R7 Trust/accuracy/compliance: 30-50 participants, planted errors, correction
  drill, provenance/licensing/accessibility/security/procurement audit.
- R8 Organizational budget/procurement: 10-15 buyer interviews, 3-5 paid pilots,
  at least 3 organizations with an existing relevant spending line.

Scorecard criteria: problem frequency/severity, current alternative, budget
owner/route, paid conversion/renewal, alert action/retention, switching,
trust/accuracy, accessibility/legal/security, unit economics, funding/sustainability,
strategic fit. Go/no-go thresholds should be pre-registered. A pass supports a
larger, longer, more representative test—not 100% validation. Residual uncertainty:
small/self-selected samples, novelty, seasonality, changing coverage, competitive
response, and the difference between stated preference and behavior.

## Recommendation

Do not present this as 100% market validation. Treat it as a structured
hypothesis map. If the goal is a real product:

1. Pick one narrow wedge and one segment, e.g. outcome/follow-up alerts for a
   specific professional or civic segment—not "all motions, all sources".
2. Run R1-R2 first (problem/alternatives + contextual observation), then a
   concierge/prototype alert test with real opted-in users.
3. Run a paid pre-commitment/pilot with a named budget owner; do not accept
   survey intent or an unpaid pilot as proof.
4. Test alert cadence/format, trust/accuracy, correction/accessibility and
   unit economics in parallel.
5. Pre-register kill criteria: low conversion/retention, no budget owner, free
   competitor satisfying the job, technical/accuracy failure, or users prefer
   digests.
6. If paid pilots fail, a grant/donation/public-good model is more honest than
   pretending a mass-market subscription business exists. Do not use desk
   research for fundraising/investment claims.

## Sources and limitations

Key sources: Tweede Kamer open-data docs and moties page; OpenTK/BesluitBron;
MotieRadar/MotieAlert/Metis/1848/Haagse Feiten/Polpo pages; TheyWorkForYou/
mySociety; LobbyControl; BesluitBron; BZK Innovation Budget; GDI programmeringsplan;
RvO; AP/GDPR/EAA/Auteurswet sources; iBestuur; Open State; mySociety impact
report; LobbyControl transparency data. A full source list is in the prior research
note and digest. Limitations: no real users, no audited financials, no independent
competitor accuracy audit, no price/usage data for most small operators, and
vendor/self-reported claims remain unverified. Dates and definitions must travel
with every figure; 2025 volumes may be atypical.
