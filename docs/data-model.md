# Data model — political information (MVP and growth)

Purpose: a usable basis for motions, amendments, documents, votes and search.
This is a design, not code.

## Principles

1. **Case ≠ Document ≠ DocumentVersion.** A Case is the dossier/process; a Document
is a publication or file; DocumentVersion is the version of that file.
Motions and amendments are usually a Case; the PDF is a Document.
2. **The relational database is the source of truth** for entities, relations and
constraints. Files go to object storage; the search index is derived and
rebuilt.
3. **Soft deletes/tombstones.** Keep deleted or redacted records for audit and
reconciliation; filter them in public views.
4. **Timeline and validity.** Member lists, factions and committees have
valid-from/valid-to. Snapshot names and roles on the linking rows so history
stays readable.
5. **Distinguish dates.** Use event date, source-updated, warehouse-updated and
ingestion time separately. UTC in the database, Amsterdam in display. A
parliamentary year starts on the third Tuesday of September, not 1 January.
6. **Null is not false.** Distinguish unknown, not applicable and not recorded. Do
not coalesce to false/0.
7. **No official topic taxonomy in the source.** Subject is free text; Rubriek is
an agenda category. Build a small curated hierarchy with provenance; do not
show automatic labels as official.
8. **Preserve the raw payload** for replay and debugging; parse asynchronously into
normal tables.
9. **No binaries in relations.** PDFs, DOCX and XML in object storage with
immutable, versioned keys and checksums.

## Entities

| Entity | Role | MVP | Core fields |
|---|---|---|---|
| `zaak` | Dossier/process: motion, amendment, bill, question, etc. | Yes | id, source_id, number (string), type, title, subject, cited title/alias, chamber, parliamentary year, date/start/end, status/withdrawn, cabinet appreciation, replaced/replaces, timestamps, deleted |
| `document` | Publication or file: motion, amendment, letter, report, verbatim transcript, annex | Yes | id, source_id, number, type, title, subject, date, chamber, content type/length, current_document_version_id, relations, timestamps, deleted |
| `document_version` | Version of a document | Yes (current) | id, document_id, version number, date, format/size, storage key/checksum, external id, is_current |
| `zaak_actor` / `document_actor` | Who did what: submitter, co-submitter, sender, addressee, rapporteur | Yes | link-id, entity, actor-type/id, role, name/faction/function snapshot, order |
| `persoon`, `fractie`, `commissie` | Persons and organizational units | Yes | id, external id, names, function, active from/to, logo/photo key |
| `person_fractie`, `commissie_lid` | Membership with validity | Later/needed | person/committee, faction, role, from/to, source |
| `besluit` | Decision on an agenda item or case; not automatically a vote | Yes, limited | id, agenda item/case, decision type, voting method, decision text, status, order |
| `stemming` | One vote by one actor on one decision | Yes, faction level | id, decision id, actor type, person/faction id, name snapshot, faction size, result, correction flag |
| `agendapunt`, `activiteit` | Agenda item and meeting/activity | Later | id, activity, subject, order, rubric, times, status |
| `vergadering`, `verslag` | Public meeting and XML report | Later | id, meeting, publication phase, correction status, storage key/checksum |
| `topic` | Curated political/subject hierarchy | Later | id, parent id, NL/EN labels, definition, source, validity |
| `ingest_run`, `sync_cursor`, `raw_payload`, `quarantine`, `reconciliation` | Operational tracking | Yes | run/cursor, raw payload, errors, reconciliation |

## Relations

- Case 1—* CaseActor; Case *—* Document via dossier or explicit links.
- Document 1—* DocumentVersion; Document *—* DocumentActor; Document *—* Case.
- Agenda item 1—* Decision 1—* Vote.
- Vote *—1 Person or Faction; a person row can also have a faction. These are two
views of the same vote, not to be added.
- Meeting 1—* Report.
- Use associative entities for roles: the same person can be submitter,
rapporteur, addressee or signatory.

## MVP scenario

- Ingestion: motions and amendments as Cases, related Documents and current
versions, submitters, factions and any votes at faction level.
- Display: a list with search/filter on date, submitter, party, type and status; a
detail page with text/source, version, submitters and result where available.
- Later: full version history, meeting minutes/reports, topics, individual votes
and deeper depth handling.
- Not in MVP: full-text search across all documents, accounts and complex
aggregations. Build those only if usage demands them.

## Data quality and pitfalls

- **Title often empty.** Of 623,882 Documents, title was empty for 386,922;
Subject was present. Use Subject, cited title or Alias as fallback.
- **Deleted records remain as placeholders.** Filter publicly on `Deleted`, but
keep the tombstone.
- **Version history is weak.** The API often shows only the current version; do
not assume all old files are downloadable. Model changes/amendments therefore
also as replacing Cases with links.
- **A vote is not a simple counter.** A row is one vote by one actor on one
decision. Person and faction rows are two views; only faction rows are the
large majority in the measured data (963,593 vs 82,056 person rows). If a row
is missing, that is “not recorded”, not “against”.
- **A decision is not automatically a vote.** Many decisions are procedural or
registrative; filter on decision type/voting method and show multiple
decisions where needed.
- **Current public snapshot:** the 250 most recent Motions. Votes are summarized
per `Decision`, not per vote or voter; the counts are For, Against, Did not
participate and Other. One agenda-item decision can apply to multiple motions,
so a vote belongs to the decision/agenda item, not automatically to one
motion. Treatment and implementation are not in the snapshot.
- **Individual votes are scarce.** Show faction results and state explicitly that
individual votes are not available, instead of interpreting zero or absence.
- **Cabinet appreciation** is not available before 2019-04-01; null then means
“not available”, not “no”.
- **“Withdrawn” and “Erroneous”** do not have fully defined semantics; review them
and do not automatically map them to “withdrawn” or “ignore this row”.
- **Coverage:** Parlis from 2008-09-01, Sesam from 2012-09-01 (the introduction
also mentions 2021-09-01 for the system), VLOS from 2013-06-25, commitments
from 2022-09-01. Older data are incomplete.
- **API limits:** 250 records per request (`$top=251` gives 400), SyncFeed 250 per
page with skiptoken, no full text via the API, near real-time. The
documentation points to v4/2.0, other sources speak of v5; pin this before
integration. SyncFeed baselines were observed on 2019-07-01 for
Document/Case/Activity and 2023-08-29 for Person; older data via OData
backfill.
- **Numbers differ.** Public page counts and API counts differ due to filters,
definitions and deleted records. Document which query you use.

## Scalability in brief

- **Small:** 1,000–10,000 documents, 10,000–100,000 visits/month, up to ~1,000
subscribers. Pages Free/Pro, static index, external mail provider.
- **Medium:** 10,000–100,000 documents, 100,000–1,000,000 visits/month,
1,000–10,000 subscribers. Pro plan, possibly external search index, D1/KV,
Tiered Cache.
- **Large:** 100,000–1,000,000 documents, 1,000,000–10,000,000 visits/month,
10,000–100,000 subscribers. R2, Workers Assets/Platforms, external search
service, sharded or managed database, Queues/Workflows.
- **Very large:** 1M+ documents. Cloudflare remains edge/DNS/WAF/CDN, but
publishing via R2/Workers Assets and separate search and mail architecture;
heavy services on containers/managed platform.
- The real dividing line is not “static versus dynamic”, but who searches, who
mails, who manages users and how often/usable the build is. See
`docs/architecture.md` and `docs/security.md`.

## Open

- Pinning the OData version (v4/2.0 vs v5).
- Exact meaning of “Withdrawn” and “Erroneous”.
- Whether historical DocumentVersion files are actually downloadable.
- Who manages the topic taxonomy and how automatic labels are tested.
- Whether individual votes belong in the MVP or only in a later phase.