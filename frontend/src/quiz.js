/** The arithmetic of the quiz. METHODOLOGIE.md explains it to the reader, under « Quiz »: change both together. */
const VALUE = { contre: 0, "plutot-contre": 1 / 3, "plutot-pour": 2 / 3, pour: 1 };
export const LABEL = { pour: "Pour", "plutot-pour": "Plutôt pour", "plutot-contre": "Plutôt contre", contre: "Contre", "sans-avis": "Sans avis" };

export const MIN_ANSWERS = 8; // opinions needed before a result means anything
const MIN_COMPARED = 5;
const PRIOR = 4; // average subjects, half agreed, added for every candidate: a high score over a few subjects is often luck
const TIE = 3; // points under which two candidates are not told apart

const hasOpinion = (answer) => answer in VALUE;
export const countOpinions = (answers) => Object.values(answers).filter(hasOpinion).length;

/** What a candidate's answer to the grid says about a statement; null when it settles nothing. */
export function positionOf(question, reponse, candidateId) {
  const read = question.cas?.[candidateId];
  if (read) return read.position;
  return reponse.non_communique ? null : (question.positions[reponse.valeur] ?? null);
}

/** 1 on the same side, 0 on the opposite one, a third or two thirds when the candidate's own position is qualified. */
export function agreement(mine, theirs) {
  if (mine === theirs) return 1;
  return 1 - Math.abs(Math.round(VALUE[mine]) - VALUE[theirs]);
}

/**
 * One candidate against the answers given. Only the statements both have settled count; « plutôt » weighs half, and a
 * theme in `doubled` twice. Without PRIOR, the candidates with the fewest public positions came first up to twice as
 * often as the average on random answers. Below a third of the answers in common, a candidate is not ranked.
 */
export function compare(questions, answers, positions, doubled = []) {
  let agreedWeight = 0;
  let comparedWeight = 0;
  let givenWeight = 0;
  const rows = questions
    .filter((q) => hasOpinion(answers[q.id]))
    .map((q) => {
      const mine = answers[q.id];
      const theirs = positions[q.id];
      const weight = (mine.startsWith("plutot") ? 0.5 : 1) * (doubled.includes(q.theme.id) ? 2 : 1);
      givenWeight += weight;
      if (!theirs) return { q, mine, theirs, state: "silent" };
      const share = agreement(mine, theirs);
      agreedWeight += weight * share;
      comparedWeight += weight;
      return { q, mine, theirs, state: share > 0.5 ? "agree" : "differ" };
    });
  const prior = (PRIOR * givenWeight) / rows.length;
  const count = (state) => rows.filter((r) => r.state === state).length;
  const common = rows.length - count("silent");
  return {
    rows,
    agreed: count("agree"),
    compared: common,
    score: Math.round((100 * (agreedWeight + prior / 2)) / (comparedWeight + prior)),
    ranked: common >= Math.max(MIN_COMPARED, rows.length / 3),
  };
}

/** Results from the closest to the furthest; at equal scores they keep the alphabetical order they came in. */
export const rank = (results) => results.filter((r) => r.ranked).sort((a, b) => b.score - a.score);
/** Those the quiz does not tell apart from the best score, left in alphabetical order. */
export function leaders(results) {
  const ranked = results.filter((r) => r.ranked);
  const best = Math.max(...ranked.map((r) => r.score));
  return ranked.filter((r) => best - r.score < TIE);
}

const KEY = "quiz";
/** The answers stay in this browser. Whatever is stored for a statement or a theme that no longer exists is dropped. */
export function readQuiz(questions) {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    // Storage blocked or unreadable: the quiz starts empty and still works until the page is closed.
  }
  return {
    answers: Object.fromEntries(questions.filter((q) => saved.answers?.[q.id] in LABEL).map((q) => [q.id, saved.answers[q.id]])),
    doubled: [...new Set(questions.map((q) => q.theme.id))].filter((id) => saved.doubled?.includes(id)),
  };
}
export function saveQuiz(state) {
  try {
    if (Object.keys(state.answers).length) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
  } catch {
    // Same case as above.
  }
}
