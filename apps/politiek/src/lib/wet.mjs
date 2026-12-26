// Pure helpers over the wet-koppeling.json snapshot. No I/O. Consumers:
// /wet/<slug>/ canonical, the "Deze motie werd wet"-band on motion
// detail, and any future filter that needs to know "does this dossier
// have a Staatsblad-Wet?".

/** Stable slug for a Stb-id. The Stb-id is already kebab, so pass through. */
export const wetSlug = (stbId) => {
  if (!stbId) return "onbekend";
  return String(stbId).toLowerCase();
};

/** First wet-entry whose motieNummers contains `nummer`, or null. */
export const wetForMotie = (data, nummer) => {
  if (!data || !Array.isArray(data.wetten)) return null;
  for (const wet of data.wetten) {
    if ((wet.motieNummers || []).includes(nummer)) return wet;
  }
  return null;
};

/** All wet-entries whose `dossiers[].nummer` matches `dossierNummer`. */
export const wettenForDossier = (data, dossierNummer) => {
  if (!data || !Array.isArray(data.wetten)) return [];
  return data.wetten.filter((wet) =>
    (wet.dossiers || []).some((d) => d.nummer === dossierNummer),
  );
};

/** motieNummers of a wet that also appear in the site snapshot. */
export const motiesInSnapshot = (wet, snapshotNummers) =>
  (wet.motieNummers || []).filter((nr) => snapshotNummers.has(nr));

/** motieNummers of a wet that do NOT appear in the site snapshot. */
export const motiesOutsideSnapshot = (wet, snapshotNummers) =>
  (wet.motieNummers || []).filter((nr) => !snapshotNummers.has(nr));

/** Shortened, readable title for a wet. Falls back to the body of the sentence. */
export const shortTitle = (fullTitle) => {
  if (!fullTitle) return "";
  const citeertitel = fullTitle.match(/\(([^()]+)\)\s*$/);
  if (citeertitel) return citeertitel[1].trim();
  const stripped = fullTitle
    .replace(/^Wet van \d+\s+\p{L}+\s+\d{4},?\s*houdende\s+(?:regels inzake\s+)?/iu, "")
    .replace(/^Wet van \d+\s+\p{L}+\s+\d{4}\s+tot\s+/iu, "");
  if (stripped === fullTitle) return fullTitle;
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
};
