# Licensing

This repository uses multiple licenses. The applicable license depends on the
component. When in doubt, ask before reusing.

The AGPL-3.0-only text in `LICENSE` covers all first-party code in this
repository: application code under `apps/politiek/`, repository-level
automation under `.github/`, and any top-level scripts, configuration or
developer tooling written for this project. Where the licence text's
reference to "documentation files" would conflict with the prose licences
below, this file controls: original written text remains CC BY 4.0.

| Component | License | Notes |
| --- | --- | --- |
| First-party source code, build scripts, templates, functions, configuration and developer tooling — including everything under `apps/politiek/`, `.github/` workflows, and any top-level scripts written for this project | AGPL-3.0-only | Full text in `LICENSE`. This applies to code, not to prose, data, images or third-party material. AGPL §13 adds a condition on top of GPL-3.0: if you modify this code and let others interact with the modified version remotely over a network, you must offer those users access to the Corresponding Source of the version they are interacting with. |
| Original written analysis, commentary, site text and documentation written for this project | CC BY 4.0 | Full legal code: https://creativecommons.org/licenses/by/4.0/legalcode.en. Attribution is required; indicate changes. |
| Tweede Kamer ODATA/SyncFeed data | CC0 1.0 | Full legal code: https://creativecommons.org/publicdomain/zero/1.0/legalcode.txt. No attribution is required; citing the source and snapshot date is good practice. |
| Snapshot and derived dataset (`apps/politiek/src/data/recent-moties.json` and its manifest) | CC0 1.0 | Contains Tweede Kamer data and derived selection/values. Original commentary added on top remains CC BY 4.0. |
| Third-party dependencies, fonts, images and other assets | Their own licenses | Not covered by AGPL-3.0 or CC. Check `package-lock.json`, `node_modules` and any asset notices. |
| `Duiding.tech` name and logo | All rights reserved | Not licensed by AGPL or CC; trademark and name rights remain with their owner. |

## Attribution examples

- Code: `© 2026 The duiding.tech contributors, AGPL-3.0-only.`
- Original text: `Duiding.tech, "[title]", [date], CC BY 4.0, [link]; changes: [summary].`
- Data: `Bron: Tweede Kamer ODATA, snapshot [date], CC0 1.0.`

Do not suggest endorsement by the Tweede Kamer or any party. The Tweede Kamer
data is provided under its own terms; this repository is an independent
processing, not an official parliamentary register.

## License history

- 2026-12-26: code switched from MIT to AGPL-3.0-only. Rationale in
  `docs/mission.md` and `COLOFON.md`: AGPL §13 adds a remote-interaction
  clause to GPL-3.0 — if a modified version of this code is reachable
  over a network, its operator must offer the Corresponding Source to
  users interacting with it. That is compatible with — and reinforces —
  this project's transparency commitments. Prior commits under MIT
  remain under MIT; the AGPL terms apply to code committed from this
  date onward.
