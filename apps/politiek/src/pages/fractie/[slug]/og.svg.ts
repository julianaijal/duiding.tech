import data from "../../../data/recent-moties.json";
import { factionSlug } from "../../../lib/motion-text.mjs";
import { buildOgSvg, svgResponse } from "../../../lib/og-template.mjs";

export function getStaticPaths() {
  const groups = new Map<string, { naam: string; zetels: number; count: number }>();
  for (const item of data.items as any[]) {
    const stemming = Array.isArray(item.stemmingen) ? item.stemmingen[0] : null;
    if (!stemming) continue;
    const facties = Array.isArray(stemming.fracties) ? stemming.fracties : [];
    for (const f of facties) {
      if (!f?.naam) continue;
      const slug = factionSlug(f.naam);
      if (!slug) continue;
      if (!groups.has(slug)) {
        groups.set(slug, { naam: f.naam, zetels: f.zetels || 0, count: 0 });
      }
      const g = groups.get(slug)!;
      g.zetels = Math.max(g.zetels, f.zetels || 0);
      g.count += 1;
    }
  }
  return Array.from(groups.entries()).map(([slug, g]) => ({
    params: { slug },
    props: { naam: g.naam, zetels: g.zetels, count: g.count },
  }));
}

export function GET({ props }: { props: { naam: string; zetels: number; count: number } }) {
  const { naam, zetels, count } = props;
  const zetelSub = zetels > 0 ? `${zetels} ${zetels === 1 ? "zetel" : "zetels"} in de Tweede Kamer` : "Stemgedrag in de Tweede Kamer";
  return svgResponse(
    buildOgSvg({
      eyebrow: "Fractie",
      title: naam,
      footerLabel: zetelSub,
      footerSub: `Stemgedrag op ${count} recente ${count === 1 ? "motie" : "moties"}`,
    }),
  );
}
