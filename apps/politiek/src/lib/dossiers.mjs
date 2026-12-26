export function dossierSlug(dossier) {
  if (!dossier || !dossier.nummer) return null;
  const toev = (dossier.toevoeging || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  return toev ? `${dossier.nummer}-${toev}` : String(dossier.nummer);
}

export function dossierKey(dossier) {
  if (!dossier || !dossier.nummer) return null;
  return `${dossier.nummer}|${dossier.toevoeging || ""}`;
}

export function groupByDossier(items) {
  const groups = new Map();
  for (const item of items) {
    const key = dossierKey(item.dossier);
    if (!key) continue;
    if (!groups.has(key)) {
      groups.set(key, {
        slug: dossierSlug(item.dossier),
        dossier: item.dossier,
        items: [],
      });
    }
    groups.get(key).items.push(item);
  }
  return [...groups.values()].sort((a, b) => b.items.length - a.items.length);
}
