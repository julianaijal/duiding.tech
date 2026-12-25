// Pure string rules for motion titles and debate names. No rewriting of
// content: everything shown still comes from the Tweede Kamer source.
// When a title does not match, fall back to the full source title.

const PATTERN =
  /^(?:nader )?(?:gewij\p{L}+ )?motie van (?:het lid|de leden) (.+?) (over|voor|bij|om|t\.v\.v\.) (.+?)\s*(\(t\.v\.v\..*?\))?$/iu;

/** "Motie van het lid X over Y" -> { subject: "Y", submitter: "X" }. */
export const splitSubject = (item) => {
  const raw = (item.onderwerp || item.titel || item.nummer || "").trim();
  const match = raw.match(PATTERN);
  if (!match) return { subject: raw, submitter: "" };
  const subject = match[3].trim();
  return {
    subject: subject.charAt(0).toUpperCase() + subject.slice(1),
    submitter: match[1]
  };
};

/** Short, readable name for the debate or bill a motion belongs to. */
export const debateName = (item) => {
  const title = (item.titel || "").replace(/\s+/g, " ").trim();
  if (title.includes("blauwe kaart")) return "Vreemdelingenwet, Europese blauwe kaart";
  if (title.startsWith("Wijziging van de Omgevingswet")) return "Wijziging van de Omgevingswet";
  const budget = title.match(
    /^Vaststelling van de begrotingssta\p{L}+ van (?:het )?(?:Ministerie van )?(.+?) ?(?:\([IVXLCDMA-Z]+\))? voor het jaar (\d+)/u
  );
  if (budget) return `Begroting ${budget[1].trim()} ${budget[2]}`;
  const act = title.match(/\((Wet [^()]+)\)$/);
  return act ? act[1] : title;
};

/**
 * URL slug for a debate landing page. Keeps Latin letters + digits,
 * folds diacritics (ë → e), collapses every other run of characters
 * into a single hyphen, and lowercases. Pure function of the label; a
 * stable slug means the same debate keeps the same URL across snapshots.
 */
export const debateSlug = (label) =>
  (label || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

/**
 * URL slug for a fractie archive page. Same rules as debateSlug, with
 * a shorter cap since fractie names are short.
 */
export const factionSlug = (naam) =>
  (naam || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
