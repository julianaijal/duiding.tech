// Pure helpers for the dossier-lifecycle timeline.
// Returns a chronological list of events for one Kamerstukdossier,
// combining motion-stemming events from the recent-moties snapshot with
// wet-afkondiging and Staatsblad-publicatie events from wet-koppeling.

const MOTIE_KIND = {
  aangenomen: "motie-aangenomen",
  verworpen: "motie-verworpen",
  geen: "motie-zonder-stemming",
};

export function eventsForDossier({ dossierNummer, snapshot, wetData }) {
  const events = [];

  for (const item of snapshot?.items ?? []) {
    if (!item?.dossier || item.dossier.nummer !== dossierNummer) continue;
    const stemming = Array.isArray(item.stemmingen) ? item.stemmingen[0] : null;
    const dateIso = pickDateIso(stemming?.besluitGewijzigdOp, item.gestartOp);
    if (!dateIso) continue;
    const bs = (stemming?.besluitSoort || "").toLowerCase();
    const outcome = bs.includes("aangenomen")
      ? "aangenomen"
      : bs.includes("verworpen")
        ? "verworpen"
        : "geen";
    events.push({
      dateIso,
      kind: MOTIE_KIND[outcome],
      label: motieLabel(item),
      href: `/moties/${item.nummer}/`,
    });
  }

  for (const wet of wetData?.wetten ?? []) {
    const belongs = (wet.dossiers || []).some((d) => d.nummer === dossierNummer);
    if (!belongs) continue;
    if (wet.afkondigingsDatum) {
      events.push({
        dateIso: wet.afkondigingsDatum,
        kind: "wet-afkondiging",
        label: wet.stbTitel || "Wet afgekondigd",
        href: `/wet/${wet.stbId}/`,
      });
    }
    if (wet.publicatieDatum) {
      events.push({
        dateIso: wet.publicatieDatum,
        kind: "wet-publicatie",
        label: `Gepubliceerd in Staatsblad ${wet.jaargang}/${wet.publicatieNummer}`,
        href: `/wet/${wet.stbId}/`,
      });
    }
  }

  return events.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
}

function pickDateIso(...candidates) {
  for (const c of candidates) {
    if (!c) continue;
    const raw = String(c);
    // A bare YYYY-MM-DD is already a calendar date; a Date roundtrip would
    // apply the host timezone and can shift the day across midnight UTC.
    const bare = raw.match(/^(\d{4}-\d{2}-\d{2})/);
    if (bare && !raw.includes("T")) return bare[1];
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  return null;
}

function motieLabel(item) {
  return (item.onderwerp || item.titel || String(item.nummer || "")).trim();
}
