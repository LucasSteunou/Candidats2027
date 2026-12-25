const NBSP = "\u00A0";
const THIN = "\u202F";

/** French typography: curly apostrophes, unbreakable spaces inside « » and before ; : ! ? % and units. */
export const typo = (text) =>
  text
    .replace(/'/g, "’")
    .replace(/« /g, `«${NBSP}`)
    .replace(/ »/g, `${NBSP}»`)
    .replace(/ (?=[;:!?](\s|$|»|\)))/g, NBSP)
    .replace(/(\d) (?=%|€|Md€|M€|TWh)/g, `$1${THIN}`);

/** Lower case, without accents or typographic variants: what a search compares. */
export const plain = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/[\u00A0\u202F]/g, " ")
    .replace(/œ/g, "oe")
    .toLowerCase();

const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const oneDecimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
export const fmtNumber = (value) => (typeof value === "number" ? number.format(value).replace("-", "\u2212") : value);
/** A poll score or average: one decimal at most; a score published as "<1" is shown as published. */
export const fmtScore = (value) => (typeof value === "number" ? oneDecimal.format(value) : value);
export const fmtPct = (value) => `${fmtScore(value)}${THIN}%`;

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const LONG_MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const monthName = (ms) => MONTHS[new Date(ms).getUTCMonth()];

/** "2016" | "2016-12" | "2016-12-01" -> "2016" | "déc. 2016" | "1er déc. 2016" */
export function fmtDate(value, months = MONTHS) {
  const [year, month, day] = String(value).split("-");
  if (!month) return year;
  const label = `${months[Number(month) - 1]} ${year}`;
  if (!day) return label;
  return `${Number(day) === 1 ? "1er" : Number(day)}${NBSP}${label}`;
}
export const fmtLongDate = (value) => fmtDate(value, LONG_MONTHS);
export const fmtTimestamp = (ms) => fmtDate(new Date(ms).toISOString().slice(0, 10));

export const firstName = (nom) => nom.slice(0, nom.indexOf(" "));
export const lastName = (nom) => nom.slice(nom.indexOf(" ") + 1);
export const plural = (n, one, many = `${one}s`) => `${fmtNumber(n)}${NBSP}${n > 1 ? many : one}`;
