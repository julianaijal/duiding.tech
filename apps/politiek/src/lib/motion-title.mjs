const submitterOnly = (value) =>
  /^(Gewijzigde )?motie van (het lid|de leden) .+? c\.s\.?$/i.test(value) &&
  !/\b(over|bij|voor|t\.v\.v\.)\b/i.test(value);

const looksLikeCouncil = (value) =>
  /^(raad|commissie|auditoraat|delegeer|adviesorgaan)\b/i.test(value) ||
  /\b(raad|commissie|auditoraat)\b/i.test(value);

export const getMotionTitle = (item) => {
  const titel = item.titel?.trim() || "";
  const onderwerp = item.onderwerp?.trim() || "";
  const citeertitel = item.citeertitel?.trim() || "";

  if (!titel && !onderwerp && !citeertitel) return item.nummer || "";

  if (titel.length >= 40 && !looksLikeCouncil(titel)) return titel;
  if (submitterOnly(onderwerp)) return titel || citeertitel || onderwerp;
  if (looksLikeCouncil(titel) && onderwerp) return onderwerp;
  if (onderwerp.length > titel.length) return onderwerp;

  return titel || citeertitel || onderwerp || item.nummer || "";
};