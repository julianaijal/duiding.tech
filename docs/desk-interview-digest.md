# Desk-based stakeholder digest: Dutch parliamentary motions tool

Status: desk-based synthesis only. No real users were interviewed, observed or
surveyed. This is hypothesis generation and language for product design, not
demand validation. All findings are labelled as inferred from public sources
unless a source note says otherwise.

Date: 2026-12-16
Mode: desk-based swarm (4 segment digests: lobbyists/NGOs, journalists,
civil servants/committee staff, researchers/civic-tech).
This digest is superseded in part by docs/mega-swarm-market-validation.md, which
adds the red-team audit and corrections; use that for the consolidated view.

## Headline findings

1. The product's job is filtering, triage and dossier workflow, not another
   document search. The four desk digests point in the same direction, but none
   is primary research; the raw material is broad and fragmented, and the value
   is turning it into a few decision-relevant signals.
2. The useful unit is a dossier/case: motion, amendment, written question or
   letter, committee agenda, vote, cabinet response, toezegging, execution
   evidence, deadline, owner and status. Document-centric browsing is not enough.
3. Alerts are the bottleneck. About 4,440 motions in 2025, 728,947 documents and
   1,030,560 votes make per-event alerting unusable. Design exception-based,
   role-based, scoped alerts with digests, quiet periods and escalation rules.
4. Trust and provenance are core requirements: official source of record,
   document identifiers, version/update timestamps, OCR vs original, provisional
   vs final status, coverage limits and "no result is not no document".
5. Data coverage has structural gaps: Tweede Kamer only (no Eerste Kamer),
   neartime not realtime, incomplete history before 2008/2013/2021/2022, no full
   attendance data, and no documented end-to-end execution tracker. OCR/scan
   quality and document text are not in the API.
6. Willingness to pay is strongest for large corporates/lobby firms, weaker for
   NGOs/small teams, and unproven for journalists. Researchers expect free/low
   cost; public-sector buyers are slow and procurement-bound. There is no
   validated Dutch motions price. Anchors: assistEU EUR 144/month for European
   Parliament data; Metis EUR 249/549 per month for 5/10 users; Polyfact
   US$219/649 for 3/unlimited seats; 1848 free Basis, Pro from EUR 100/month.
7. Raw government data is commoditised. Paid value sits in curation, alert
   precision, dossier assembly, interpretation, integration and support.
8. Sustainability is mixed: grants/donations/membership can fund a free core,
   but OpenTK is one-man/single-machine, Politwoops ended after a platform
   change, and mySociety's income fell 15%. Plan a mixed model, multiple
   maintainers and reserves.

## Segment snapshots

### Lobbyists, public-affairs professionals and NGOs/trade associations

Likely jobs:

- Early warning: detect a relevant motion, amendment, question, letter or agenda
  item before the dossier reaches a decisive stage.
- Triage: judge relevance, urgency and likely significance without reading every
  document.
- Prepare: turn a signal into a position paper, talking points, amendment note
  or coalition letter with citations and timeline.
- Track: follow introduction, debate, vote, ministerial response/letter and
  follow-up; know adoption status.
- Coordinate: give team/board/senior management a decision-oriented briefing.

Current practice: manual patchwork of official sources, Google Alerts/RSS, and
for larger budgets Polpo, Metis, Quorum/FiscalNote or consultancy. Quiet periods
often weekly; active legislative/budget/election periods daily or real-time for
targeted items. The Dutch lobbying register is voluntary, access-based since
2012, and does not record legislative topic or lobbying budget; there is no
Senate equivalent.

Key tensions:

- Large corporates/lobby firms can plausibly justify low-hundreds-of-euros-per-
  month monitoring; NGOs/small teams may prefer free/open tools, shared or
  co-funded access, or project consultancy.
- Breadth vs signal-to-noise; speed vs verification; AI convenience vs
  accountability.
- Open data commoditised vs paid convenience in dossier assembly and alerts.

Gaps: no segment sizing, budget, usage or satisfaction data; no Polpo price or
independent benchmark; no measured alert-frequency preferences; no switching or
WTP evidence.

### Journalists and small newsrooms

Likely jobs:

- Verify votes and context quickly; get versioned documents and official links.
- Produce a citable story/analysis with faction-level votes and seat totals.
- Export data for investigation or CMS/headless pipeline.
- Monitor a dossier through readings, amendments and decisions without alert
  fatigue.

Current alternatives: official site/Debat Direct (free alerts on debate start,
returning topic, selected MP), OpenTK (fast monitors, minute-level email),
BesluitBron (bulk export/reproducible queries), Metis/Polpo (public affairs/NGO
or monitoring, not newsroom-specific), Parlement.com (reference, subsidized).

Key insights:

- Verification-first is the differentiator: document versions/update timestamps,
  direct PDF/Kamer links, faction vote totals with seats, reproducible exports,
  clear caveats.
- Near-time metadata can precede final documents or votes; alert too early and
  you risk premature or wrong claims.
- No documented CMS/headless export or newsroom-specific pricing; bulk export
  exists in BesluitBron but not a full newsroom workflow.
- Public subsidy exists for free reference infrastructure (Parlement.com:
  EUR 400k/year in 2023, EUR 200k/year for 2026-2027), but that is not an
  alerts service.
- Pricing evidence is mostly other buyers: Metis EUR 249/549 per month for
  5/10 users; Polyfact US$219/649 for 3/unlimited seats; these are not
  newsroom motion-alert products.

Gaps: no Eerste Kamer data, no full-text search via API, incomplete history,
no attendance data, no documented motion-outcome/response workflow, no evidence
of newsroom willingness/ability to pay. 6-10 real journalist/newsroom interviews
are needed before build or pricing commitments.

### Civil servants, faction/committee staff

Likely jobs:

- Maintain a case/workflow view: motion or commitment, agenda, vote, cabinet
  response, execution evidence, deadline, owner, status.
- Run annual rappel cycles and committee status discussions; track deadlines and
  partial fulfilment.
- Escalate only decision-relevant changes; avoid alert fatigue.
- Provide evidence-based status memos and coordinate with ministry/other
  bodies.

Desk-based workflow pattern: annual toezeggingen/motierappels, committee debates,
ambtelijk memos with proposals on status/deadline, and status judgments
("voldaan", "deels voldaan", "openstaand"). This is inference from public
committee records, not observed user behaviour. Adoption is a request to the cabinet, not
execution. Suspended motions lapse after 12 weeks in the Tweede Kamer (6 months
in the Eerste Kamer) if not voted. Execution can be organised by a dedicated
group.

Scale: 4,440 motions in 2025 (peak 5,010 in 2022), 728,947 documents,
1,030,560 votes, a reported 1,577 toezeggingen awaiting handling (likely from
a 2019 letter, not a current 2026 count; open Toezeggingenregistratie data
starts 1 Sep 2022), and 200-250 open question sets; one committee rappel had
27 toezeggingen and 4 motions. The official portal has no full attendance data;
only planned/quorum/speaker-level data.
No documented end-to-end execution tracker; rappel pages are snapshots.

Key tensions:

- Timeliness vs authority: near-time/live records vs corrected official versions;
  provisional alerts can mislead.
- Completeness vs attention: 728,947 documents/1,030,560 votes exceed human
  capacity; per-event alerts unusable without scoping.
- Automation vs accountability: "voldaan"/"deels voldaan" are judgments; automated
  status changes can overstate compliance.
- Neutrality vs relevance: serve factions, committees and civil servants without
  favouring one.
- Funding: BZK Digital Government Innovation Budget 2027 (registration opens
  1 March; projects Sept 2027-Aug 2028) if a public partner and impact fit;
  internal "Open, unless"/OSPO, maintenance grants, commercial sale uncertain.

Gaps: no attendance data, no unified status semantics, no public end-to-end
execution tracker, no cross-chamber integration, no user research on alert
thresholds/workload/trust, GDPR/parliamentary confidentiality review needed.

### Researchers/academia and civic-tech users

Likely jobs:

- Bulk access, snapshots and reproducible exports (CSV, JSON, Parquet) with
  schema/version/query manifests, retrieval timestamps and checksums.
- Stable identifiers, joins across Zaak/Document/Besluit/Stemming, and coverage
  notes.
- Alerts at motion/zaak/dossier/committee level for amendments, answers, votes
  or deletions; digest/channel choices.
- Trust: official vs unofficial, version history, retrieval date, quality caveats.

Observed infrastructure: free keyless OData/SyncFeed; 250-row cap; SyncFeed
change feed with skiptoken and soft deletes; v5 renamed fields, v4 retired
1 Oct 2026; source systems start 2008/2013/2021/2022. OpenTK is 100% open source,
about 28 GB SQLite plus about 138 GB documents, and offers monitors; the Kamer
portal logs outages/maintenance. Public motions call for preserving researcher
access to CBS/VGO restricted data, showing access/trust is live policy.

Key tensions:

- Live freshness vs frozen reproducibility: alerts need near-real-time; citations
  need stable snapshots. Ship live views plus explicit as-of snapshots and diffs.
- Breadth vs curation/trust: official data broad but Kamer search gaps; OpenTK
  richer context but unofficial/volunteer-dependent. Anchor on official source
  links, label unofficial processing, expose quality flags.
- Open data vs liability/endorsement: CC0 permits reuse, but the Kamer disclaims
  endorsement/warranty; portraits/logos have separate terms.
- Automation vs verification: bulk sync is efficient, but deletions/updates/schema
  changes can silently corrupt analyses. Track GUIDs/versions, validate counts,
  log schema changes, provide reconciliation reports.
- Public-benefit mission vs sustainable funding: free/volunteer/academic support
  may not cover a reliable product; no pricing should be assumed.

Gaps: no primary user research; no API stability/SLA/rate-limit guarantees beyond
250 rows; unclear version-history depth; no Eerste Kamer; pre-2008/2013/2021/2022
gaps; no pricing/funding data; no evidence on how researchers weigh official vs
unofficial aggregators.

## Cross-segment patterns

| Pattern | Common desk-based themes | Implication |
|---|---|---|
| Workflow > search | The problem is dossier/triage/follow-up, not exhaustive search | Build a case view and alert engine first |
| Alert design matters | All mention fatigue/noise and need scoped cadence/channels | Exception-based alerts, digests, quiet hours, escalation |
| Trust/provenance | Official source, versions, freshness, coverage, no false "no result" | Make provenance and quality labels core, not footer |
| Data gaps | Eerste Kamer, attendance, full execution, historical completeness | Document limits; do not imply uniform coverage |
| Segment heterogeneity | Large firms/lobbyists vs NGOs/small teams vs journalists vs researchers | Tiered/free/nonprofit/coalition options; procurement path for public sector |
| AI/verification | Useful for summary/navigation, not authority | Cite-first, human review, no definitive claims |
| Open data commoditised | Raw data free; value in curation/integration/support | Paid value in alerts, assembly, exports, support, not raw access |

## Product implications

- **Core:** dossier/case page + alert engine + export/feeds. Not a generic search
  bar.
- **Alert triggers:** new/changed/amended motion; answer to written question;
  committee agenda item; vote; cabinet response; toezegging deadline/status;
  execution evidence/report. Roll up by dossier; dedupe; offer daily digest,
  targeted real-time and weekly round-up; quiet hours; snooze.
- **Trust:** official source link; document number/date/version/updated;
  provisional vs final; OCR/scan vs text; coverage notes; correction history;
  "no result is not no document"; explicit unofficial label where applicable.
- **Data:** OData/SyncFeed mirror; SyncFeed incremental; 250-row pagination;
  soft deletes; v5 renames/v4 retirement; per-source coverage; snapshots and
  CSV/JSON/Parquet exports with schema/query manifest and retrieval timestamp.
- **Pricing:** free core; paid Pro for organisations/teams; nonprofit/coalition
  tier; public-sector procurement path; avoid mass citizen pay. Validate with
  paid pilots; use anchors but do not assume a Dutch motions price.
- **AI:** defer free-form chat; add bounded, citation-first summarise/compare
  after search/alerts validate. Treat retrieved text as untrusted input; require
  human review for external decisions.
- **Eerste Kamer:** later or separate; no official API through this portal; do
  not imply full cross-chamber coverage.
- **Sustainability:** open source where possible, multiple maintainers, mixed
  funding (donations/membership, grants, paid organisations, limited
  sponsorship with firewall), procurement as optional/slow; no single-maintainer
  dependency.

## What still needs real-user validation

- 6-10 journalist/newsroom interviews; 12-20 total across four segments, with
  screen-shared workflows and last-three-dossier reconstruction.
- Alert-concept test with realistic backlogs: relevance, actionability, noise,
  channel preference, decision impact.
- Price/choice exercise with budget owners: free/open, low-tier monthly, all-in
  annual, bundled consultancy; separate corporate and NGO budgets; stated WTP is
  weak evidence.
- Trust/verification test: AI summary with/without citations, freshness/source
  links, OCR caveats, execution gaps; ask whether users would rely on it.
- Public-sector procurement/NGO coalition purchasing: budget owner, contract/
  audit/accessibility terms, shared licenses.
- Data/OCR accuracy and coverage audit on a sample of Dutch PDFs; test snapshot/
  export reproducibility.
- Adoption and maintenance: who owns the product, funding route, key-person risk,
  migration plan.

If real interviews remain impossible, label this digest as desk-based hypotheses
and do not present it as customer validation.

## Key sources

- Tweede Kamer, Moties: https://www.tweedekamer.nl/kamerstukken/moties
- Tweede Kamer Open Data intro: https://opendata.tweedekamer.nl/documentatie/introductie
- Tweede Kamer technical FAQ: https://opendata.tweedekamer.nl/veelgestelde-vragen/techniek
- Tweede Kamer data FAQ: https://opendata.tweedekamer.nl/veelgestelde-vragen/data
- OpenTK: https://berthub.eu/tkconv/
- OpenTK monitors part 2: https://berthub.eu/articles/posts/welkom-bij-opentk-deel-2/
- BesluitBron/OpenTK: https://besluitbron.nl/en/documentation/besluitbron/bronnen/opentk
- BesluitBron journalists: https://besluitbron.nl/en/journalists
- Polpo NL monitoring: https://polpo.com/nl/dashboards/nl-monitoring/
- Metis: https://metismonitor.nl/
- Parlement.com: https://www.parlement.com/motie
- Debat Direct: https://www.tweedekamer.nl/debat_en_vergadering/debat-direct
- Parlement.com subsidy/Presidium record: https://www.tweedekamer.nl/kamerleden_en_commissies/presidium/presidiumvergaderingen
- Eerste Kamer rappel/committee: https://www.eerstekamer.nl/nonav/commissievergadering/20261215_ocw
- Eerste Kamer ambtelijk memo: https://www.eerstekamer.nl/bijlage/20261125/ambtelijk_memo_motie_en_2/document3/f=/vn2xnh27mgoq.pdf
- Eerste Kamer BIZA response: https://www.eerstekamer.nl/9370000/1/j9vvkfvj6b325az/vn26bsilwrz9
- BZK Innovation Budget: https://www.nldigitalgovernment.nl/overview/innovation-budget/
- Open Data Index TK: https://www.opendataindex.nl/bron/tweedekamer-opendata
- assistEU pricing: https://assisteu.eu/pricing/
- Public Matters monitoring guide: https://publicmatters.nl/en/blog/how-to-track-political-decision-making-as-an-organization/
- ABN AMRO government matters: https://www.abnamro.com/en/about-abn-amro/information/government-matters
- House of Representatives lobbies: https://www.houseofrepresentatives.nl/how-parliament-works/extra-parliamentary-groups-lobbies-0
- Rights Forum monitor: https://rightsforum.org/the-rights-forum-presenteert-parlementaire-palestina-monitor-we-brengen-den-haag-naar-de-straat/
