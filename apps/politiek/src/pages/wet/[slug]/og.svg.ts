import wetData from "../../../data/wet-koppeling.json";
import { shortTitle } from "../../../lib/wet.mjs";
import { buildOgSvg, svgResponse } from "../../../lib/og-template.mjs";

interface Wet {
  stbId: string;
  stbTitel?: string;
  publicatieNummer?: string;
  jaargang?: string;
  afkondigingsDatum?: string;
}

export function getStaticPaths() {
  return wetData.wetten.map((wet: Wet) => ({
    params: { slug: String(wet.stbId || "").toLowerCase() },
    props: { wet },
  }));
}

const dateFormatter = new Intl.DateTimeFormat("nl-NL", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function GET({ props }: { props: { wet: Wet } }) {
  const { wet } = props;
  const short = shortTitle(wet.stbTitel) || wet.stbTitel || "Wet";
  const stbRef = `Staatsblad ${wet.jaargang || "?"}/${wet.publicatieNummer || "?"}`;
  const afkondiging = wet.afkondigingsDatum
    ? `Afgekondigd ${dateFormatter.format(new Date(`${wet.afkondigingsDatum}T00:00:00`))}`
    : "";
  return svgResponse(
    buildOgSvg({
      eyebrow: stbRef,
      title: short,
      footerLabel: stbRef,
      footerSub: afkondiging,
    }),
  );
}
