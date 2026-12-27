import data from "../../../data/recent-moties.json";
import { buildOgSvg, svgResponse } from "../../../lib/og-template.mjs";

interface MotionItem {
  nummer: string;
  dossier?: { nummer?: number; toevoeging?: string; titel?: string } | null;
  stemmingen?: Array<{ besluitSoort?: string }> | null;
}

export function getStaticPaths() {
  const slugOf = (d: { nummer: number; toevoeging?: string }) => {
    const toev = (d.toevoeging || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
    return toev ? `${d.nummer}-${toev}` : String(d.nummer);
  };
  const keyOf = (d: { nummer: number; toevoeging?: string }) => `${d.nummer}|${d.toevoeging || ""}`;
  const groups = new Map<string, { slug: string; dossier: { nummer: number; toevoeging?: string; titel?: string }; items: MotionItem[] }>();
  for (const item of data.items as MotionItem[]) {
    const d = item.dossier;
    if (!d || !d.nummer) continue;
    const key = keyOf(d);
    if (!groups.has(key)) {
      groups.set(key, { slug: slugOf(d), dossier: d, items: [] });
    }
    groups.get(key)!.items.push(item);
  }
  return Array.from(groups.values()).map((g) => ({
    params: { slug: g.slug },
    props: { dossier: g.dossier, items: g.items },
  }));
}

export function GET({ props }: { props: { dossier: { nummer: number; toevoeging?: string; titel?: string }; items: MotionItem[] } }) {
  const { dossier, items } = props;
  let aangenomen = 0;
  let verworpen = 0;
  for (const item of items) {
    const bs = (item.stemmingen?.[0]?.besluitSoort || "").toLowerCase();
    if (bs.includes("aangenomen")) aangenomen += 1;
    else if (bs.includes("verworpen")) verworpen += 1;
  }
  const nr = `${dossier.nummer}${dossier.toevoeging || ""}`;
  const totaal = items.length;
  const sub = `${totaal} ${totaal === 1 ? "motie" : "moties"} · ${aangenomen} aangenomen · ${verworpen} verworpen`;
  return svgResponse(
    buildOgSvg({
      eyebrow: `Dossier ${nr}`,
      title: dossier.titel || `Dossier ${nr}`,
      footerLabel: `Dossier ${nr}`,
      footerSub: sub,
    }),
  );
}
