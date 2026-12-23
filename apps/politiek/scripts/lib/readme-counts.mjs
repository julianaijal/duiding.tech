// Shared renderer for the managed README counts block.
//
// Both update-data-counts.mjs (writer) and check-docs-state.mjs (verifier)
// render the same string from the manifest, so drift between the two
// scripts is impossible by construction.
//
// The block sits between the markers below; everything inside is rewritten
// in full on each refresh. Edit this template to change the wording; the
// counts themselves come from the manifest.

export const README_BLOCK_START = "<!-- counts:start -->";
export const README_BLOCK_END = "<!-- counts:end -->";

const nl = new Intl.NumberFormat("nl-NL");

function formatSnapshotDate(iso) {
  if (!iso) return "onbekend";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "onbekend";
  return new Intl.DateTimeFormat("nl-NL", {
    dateStyle: "long",
    timeZone: "Europe/Amsterdam",
  }).format(date);
}

/**
 * Render the Dutch counts paragraph for the project READMEs.
 * Pure: input manifest + counts -> string. No I/O.
 */
export function renderReadmeCountsBlock({ manifest, withDecisions, withoutDecisions, factionRows }) {
  const items = nl.format(manifest.itemCount);
  const source = nl.format(manifest.sourceCount);
  const faction = nl.format(factionRows);
  const snapshotDate = formatSnapshotDate(manifest.fetchedAt);
  return [
    README_BLOCK_START,
    `<!-- Automatisch bijgewerkt door scripts/update-data-counts.mjs. Niet handmatig bewerken. -->`,
    `- Snapshot: ${items} moties (van ${source} in de bron)`,
    `- Stemmingen: ${withDecisions} moties met één direct stemmingbesluit, ${withoutDecisions} zonder`,
    `- Fractieregels: ${faction} (17 fracties per besluit, 150 zetels)`,
    `- Snapshot-datum: ${snapshotDate}`,
    README_BLOCK_END,
  ].join("\n");
}

/**
 * Replace the counts block in `text` with `rendered`.
 * Returns the new text (unchanged if markers absent).
 * Throws if only one of the two markers is present.
 */
export function replaceReadmeCountsBlock(text, rendered) {
  const startIdx = text.indexOf(README_BLOCK_START);
  const endIdx = text.indexOf(README_BLOCK_END);
  if (startIdx === -1 && endIdx === -1) return text;
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error("README counts block markers are unbalanced");
  }
  const before = text.slice(0, startIdx);
  const after = text.slice(endIdx + README_BLOCK_END.length);
  return `${before}${rendered}${after}`;
}
