/**
 * Candidates grouped by the answer they gave to one question: the options in the order of the grid, figures from the
 * lowest to the highest, candidates in the order received (alphabetical). Free-text answers are not grouped.
 */
export function groupAnswers(question, rows) {
  const answered = rows.filter((r) => !r.reponse.non_communique);
  const silent = rows.filter((r) => r.reponse.non_communique);
  if (question.type === "texte") return { groups: [], texts: answered, silent };

  const byValue = new Map((question.options ?? []).map((option) => [option, []]));
  for (const row of answered) byValue.set(row.reponse.valeur, [...(byValue.get(row.reponse.valeur) ?? []), row]);
  const groups = [...byValue].map(([valeur, members]) => ({ valeur, rows: members }));
  if (question.type === "nombre") {
    const rank = (v) => (typeof v === "number" ? v : Infinity); // « Autre » comes last
    groups.sort((a, b) => rank(a.valeur) - rank(b.valeur));
  }
  return { groups, texts: [], silent };
}
