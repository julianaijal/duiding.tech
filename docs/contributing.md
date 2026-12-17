# Bijdragen en conventies

## Branches

- `feat/<onderwerp>-korte-beschrijving` voor nieuwe functionaliteit
- `fix/<onderwerp>-korte-beschrijving` voor correcties
- `docs/...` voor documentatie
- `chore/...` voor onderhoud en configuratie

Gebruik de app als scope waar die van toepassing is, bijvoorbeeld `feat/politiek-tekstopsommen-toevoegen`.

## Commits

Gebruik Conventional Commits: `type(scope): beschrijving`.

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `build`, `ci`.

Voorbeelden:

- `docs(adr): domein- en repo-structuur vastleggen`
- `feat(politiek): filteren op datum toevoegen`
- `fix(politiek): verkeerde datum van motie corrigeren`

Schrijf de beschrijving in het Nederlands of Engels, maar houd het consequent. Leg in de body uit waarom, niet alleen wat.

### Atomaire commits

Eén commit = één reden. Geen combinatie van een fix, een nieuwe feature en
afhankelijkheids-updates in dezelfde commit. Tests en docs mogen mee bij de
change die ze dekken; een losse test of documentatie wordt een eigen commit.
Bij twijfel: kleiner splitsen. Als een commit al is gezet en moet worden
gesplitst, is history-rewrite/force-push alleen met expliciete goedkeuring.

## Pull requests

- Klein en gericht; één reden per PR.
- Koppel een issue als er een is.
- Beschrijf wat en waarom, hoe te testen, en voeg screenshots toe bij UI-wijzigingen.
- Werk docs bij als gedrag of architectuur verandert.
- Geen gevoelige data in commits: geen abonnees, tokens of persoonsgegevens.
- Houd PR's zo klein mogelijk; grote refactors apart doen.

## Review

- Eén approval is voor kleine wijzigingen meestal voldoende; infra, data en security vragen mogelijk meer.
- Beoordeel op correctheid, leesbaarheid, testbaarheid, documentatie en privacy/security.
- Bij twijfel over data: bron en beperkingen nagaan, niet invullen.

## Instellingen en secrets

- Formatteren, linten en tests worden ingesteld bij de eerste app; dit document is de conventie tot dan.
- Secrets via GitHub Actions of Cloudflare; nooit committen.
- Licentie: zie `LICENSING.md`. Code MIT; origineel schrijfwerk CC BY 4.0;
  Tweede Kamer-data en snapshot CC0 1.0. Wijzig de scope alleen bewust en
  met een aparte commit.

## Taal

Documentatie in het Nederlands. Code en commit-types in het Engels of conform de bestaande conventie van de app; houd het binnen een app consistent.
