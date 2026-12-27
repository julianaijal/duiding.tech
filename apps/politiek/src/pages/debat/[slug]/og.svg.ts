import data from "../../../data/recent-moties.json";
import { debateName, debateSlug } from "../../../lib/motion-text.mjs";
import { buildOgSvg, svgResponse } from "../../../lib/og-template.mjs";

interface MotionItem {
  stemmingen?: Array<{ besluitSoort?: string }> | null;
}

export function getStaticPaths() {
  const groups = new Map<string, { label: string; items: MotionItem[] }>();
  for (const item of data.items as any[]) {
    const label = debateName(item);
    if (!label) continue;
    const slug = debateSlug(label);
    if (!slug) continue;
    if (!groups.has(slug)) groups.set(slug, { label, items: [] });
    groups.get(slug)!.items.push(item as MotionItem);
  }
  return Array.from(groups.entries()).map(([slug, group]) => ({
    params: { slug },
    props: { label: group.label, items: group.items },
  }));
}

export function GET({ props }: { props: { label: string; items: MotionItem[] } }) {
  const { label, items } = props;
  let aangenomen = 0;
  let verworpen = 0;
  for (const item of items) {
    const bs = (item.stemmingen?.[0]?.besluitSoort || "").toLowerCase();
    if (bs.includes("aangenomen")) aangenomen += 1;
    else if (bs.includes("verworpen")) verworpen += 1;
  }
  const totaal = items.length;
  const sub = `${totaal} ${totaal === 1 ? "motie" : "moties"} · ${aangenomen} aangenomen · ${verworpen} verworpen`;
  return svgResponse(
    buildOgSvg({
      eyebrow: "Debat",
      title: label,
      footerLabel: "Debat",
      footerSub: sub,
    }),
  );
}
