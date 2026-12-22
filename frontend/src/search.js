import { plain } from "./format.js";

/**
 * Every searchable line of the app: { kind, titre, texte, path, nom, key }. `key` is the normalised text that is compared.
 * `fiches` is a Map of the active fiches, by id.
 */
export function buildIndex(candidatures, themes, fiches) {
  const entries = [];
  const add = (entry) => entries.push({ ...entry, key: plain(`${entry.nom ?? ""} ${entry.titre} ${entry.texte ?? ""}`) });

  for (const c of candidatures) add({ kind: "candidat", titre: c.nom, texte: c.resume.parti.nom, path: `/c/${c.id}` });
  for (const theme of themes) {
    for (const q of theme.sous_themes.flatMap((st) => st.questions)) {
      add({ kind: "question", titre: q.intitule, texte: theme.titre, path: `/comparer/${theme.id}/${q.id}` });
    }
  }
  for (const [id, fiche] of fiches) {
    for (const theme of themes) {
      const path = `/c/${id}/programme/${theme.id}`;
      const { reponses, mesures = [] } = fiche.programme.themes[theme.id];
      for (const m of mesures) add({ kind: "position", nom: fiche.nom, titre: m.intitule, texte: m.detail, path });
      for (const q of theme.sous_themes.flatMap((st) => st.questions)) {
        const r = reponses[q.id];
        if (r.non_communique) continue;
        const valeur = typeof r.valeur === "number" ? `${r.valeur} ${q.unite}` : r.valeur;
        add({ kind: "position", nom: fiche.nom, titre: q.intitule, texte: [valeur, r.precision].filter(Boolean).join(". "), path });
      }
    }
  }
  return entries;
}

/** The words of a query, without their plural mark, so that « retraites » also finds « retraite ». */
export const terms = (query) =>
  plain(query)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1)
    .map((t) => (t.length > 3 ? t.replace(/[sx]$/, "") : t));

/** Lines that contain every word of the query, those with a match in their title first; the order is kept otherwise. */
export function search(index, query) {
  const words = terms(query);
  if (!words.length) return [];
  const inTitle = (e) => words.every((w) => plain(e.titre).includes(w));
  const hits = index.filter((e) => words.every((w) => e.key.includes(w)));
  return [...hits.filter(inTitle), ...hits.filter((e) => !inTitle(e))];
}

/** The part of a text around the first word found, cut at spaces. */
export function excerpt(text, query, length = 180) {
  if (text.length <= length) return text;
  const compared = plain(text); // same length as the text, but for a rare « œ »
  const found = terms(query).map((w) => compared.indexOf(w)).filter((i) => i >= 0);
  const at = found.length ? Math.min(...found) : 0;
  const start = at < length / 2 ? 0 : text.indexOf(" ", at - length / 3) + 1;
  const end = start + length >= text.length ? text.length : text.lastIndexOf(" ", start + length);
  return `${start ? "… " : ""}${text.slice(start, end)}${end < text.length ? " …" : ""}`;
}
