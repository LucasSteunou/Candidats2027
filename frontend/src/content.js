import ficheIndex from "virtual:fiches";

import journalData from "../../content/journal.json";
import perimetreData from "../../content/perimetre.json";
import quizData from "../../content/quiz.json";
import sondagesData from "../../content/sondages.json";
import themesData from "../../content/themes.json";
import { typo } from "./format.js";

const RAW_KEYS = new Set(["id", "url", "date", "consulte", "maj", "sources", "origine", "type"]);

/** French typography for every displayed string of a document; ids, dates and URLs are left alone. */
function polish(node, key) {
  if (typeof node === "string") return RAW_KEYS.has(key) ? node : typo(node);
  if (Array.isArray(node)) return node.map((v) => polish(v, key));
  if (node && typeof node === "object") {
    // `sources` is a list of ids inside a text, and a registry of documents at the root.
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, polish(v, k)]));
  }
  return node;
}

export const perimetre = polish(perimetreData);
export const sondages = polish(sondagesData);
export const themes = polish(themesData.themes);
export const reperesSources = polish(themesData.sources);
export const journal = polish(journalData.entrees);
export const QUESTION_COUNT = themes.flatMap((t) => t.sous_themes.flatMap((st) => st.questions)).length;

const grid = new Map(themes.flatMap((theme) => theme.sous_themes.flatMap((st) => st.questions.map((question) => [question.id, { theme, question }]))));
export const quizSources = polish(quizData.sources);
/** The statements of the quiz, each with the key question it is about; the options are keyed as they are displayed. */
export const quiz = quizData.questions.map((q) => ({
  ...polish(q),
  ...grid.get(q.id),
  positions: Object.fromEntries(Object.entries(q.positions).map(([option, position]) => [typo(option), position])),
}));

const summaries = new Map(polish(ficheIndex).map((s) => [s.id, s]));

// perimetre.json is kept in alphabetical order by last name (checked by the Python tests).
export const candidatures = perimetre.candidatures.map((c) => ({ ...c, resume: summaries.get(c.id) }));

// A withdrawn candidature keeps its fiche as an archive, outside the lists, the comparator and the poll averages.
export const isActive = (c) => c.statut !== "retire";
export const activeCandidatures = candidatures.filter(isActive);
export const withdrawnCandidatures = candidatures.filter((c) => !isActive(c));
export const candidature = (id) => candidatures.find((c) => c.id === id);

const loaders = import.meta.glob("../../content/candidatures/*.json", { import: "default" });
const loading = new Map();

/** The full fiche, loaded once. The promise is kept, so React's `use` can read it again on every render. */
export function loadFiche(id) {
  if (!loading.has(id)) loading.set(id, loaders[`../../content/candidatures/${id}.json`]().then((fiche) => polish(fiche)));
  return loading.get(id);
}

let all;
/** Every active fiche, by id. */
export function loadActiveFiches() {
  all ??= Promise.all(activeCandidatures.map((c) => loadFiche(c.id))).then((list) => new Map(list.map((f) => [f.id, f])));
  return all;
}
