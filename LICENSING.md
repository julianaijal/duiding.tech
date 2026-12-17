# Licensing

This repository uses multiple licenses. The applicable license depends on the
component. When in doubt, ask before reusing.

The MIT text in `LICENSE` is used for code, scripts, templates, functions and
configuration. Where its reference to "documentation files" would conflict with
the prose licenses below, this file controls: original written text remains
CC BY 4.0.

| Component | License | Notes |
| --- | --- | --- |
| Source code, build scripts, templates, functions, configuration and developer tooling under `apps/politiek` | MIT 2026 Julian Aijal | Full text in `LICENSE`. This applies to code, not to prose, data, images or third-party material. |
| Original written analysis, commentary, site text and documentation written for this project | CC BY 4.0 | Full legal code: https://creativecommons.org/licenses/by/4.0/legalcode.en. Attribution is required; indicate changes. |
| Tweede Kamer ODATA/SyncFeed data | CC0 1.0 | Full legal code: https://creativecommons.org/publicdomain/zero/1.0/legalcode.txt. No attribution is required; citing the source and snapshot date is good practice. |
| Snapshot and derived dataset (`apps/politiek/src/data/recent-moties.json` and its manifest) | CC0 1.0 | Contains Tweede Kamer data and derived selection/values. Original commentary added on top remains CC BY 4.0. |
| Third-party dependencies, fonts, images and other assets | Their own licenses | Not covered by MIT or CC0. Check `package-lock.json`, `node_modules` and any asset notices. |
| `Duiding.tech` name and logo | All rights reserved | Not licensed by MIT or CC; trademark and name rights remain with their owner. |

## Attribution examples

- Code: `© 2026 Julian Aijal, MIT.`
- Original text: `Duiding.tech, "[title]", [date], CC BY 4.0, [link]; changes: [summary].`
- Data: `Bron: Tweede Kamer ODATA, snapshot [date], CC0 1.0.`

Do not suggest endorsement by the Tweede Kamer or any party. The Tweede Kamer
data is provided under its own terms; this repository is an independent
processing, not an official parliamentary register.