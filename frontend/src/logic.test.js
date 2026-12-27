import { expect, test } from "vitest";

import { fmtDate, fmtNumber, plain, typo } from "./format.js";
import { pollMeans, rollingAverage, windowAverage } from "./polls.js";
import { groupAnswers } from "./positions.js";
import { agreement, compare, leaders, positionOf, rank } from "./quiz.js";
import { buildIndex, excerpt, search } from "./search.js";
import { cutText } from "./ui.jsx";

const poll = (end, ...hypotheses) => ({ terrain: [end, end], hypotheses: hypotheses.map((scores) => ({ scores })) });
const polls = [poll("2026-09-01", { a: 10 }), poll("2026-10-10", { a: 20, b: 5 }, { a: 30 }), poll("2026-10-20", { b: 7, d: "<1" })];

test("a poll counts once, whatever its number of hypotheses", () => {
  expect(pollMeans(polls, "a").map((p) => p.value)).toEqual([10, 25]);
});

test("the 30-day window drops older polls and keeps the lowest and highest published scores", () => {
  const points = pollMeans(polls, "a");
  expect(windowAverage(points, Date.parse("2026-10-20"))).toEqual({ value: 25, n: 1, min: 20, max: 30 });
  expect(rollingAverage(points).map((p) => p.value)).toEqual([10, 25]);
  expect(windowAverage(pollMeans(polls, "c"), Date.parse("2026-10-20"))).toBeNull();
});

test("a score published as « moins de 1 % » counts for 0.5 and is shown as published", () => {
  expect(windowAverage(pollMeans(polls, "d"), Date.parse("2026-10-20"))).toEqual({ value: 0.5, n: 1, min: "<1", max: "<1" });
});

test("partial dates read naturally", () => {
  expect(["2016", "2016-12", "2016-12-01", "2026-05-03"].map((d) => fmtDate(d))).toEqual(["2016", "déc. 2016", "1er\u00A0déc. 2016", "3\u00A0mai 2026"]);
});

test("French typography is applied at display, and a search ignores it", () => {
  expect(typo("l'écart : « 19,58 % »")).toBe("l’écart\u00A0: «\u00A019,58\u202F%\u00A0»");
  expect(fmtNumber(-24.7)).toBe("\u221224,7");
  expect(plain("L’Écart d’œuvre")).toBe("l'ecart d'oeuvre");
});

test("a cut hides at least two lines and never stops inside « »", () => {
  expect(cutText("mot ".repeat(60), 240)).toBeNull(); // under the threshold, shown in full
  const cut = cutText(`${"mot ".repeat(50)}« une citation qui continue ${"encore ".repeat(60)}»`, 240);
  expect(cut.endsWith("…")).toBe(true);
  expect(cut).not.toContain("«");
});

const row = (id, reponse) => ({ c: { id }, reponse });
const ids = (rows) => rows.map((r) => r.c.id);

test("choices keep the order of the grid, options nobody holds included", () => {
  const question = { type: "choix", options: ["Baisse", "Maintien", "Hausse"] };
  const { groups, silent } = groupAnswers(question, [
    row("a", { valeur: "Hausse" }),
    row("b", { valeur: "Autre" }),
    row("c", { non_communique: "2026-12-01" }),
    row("d", { valeur: "Hausse" }),
  ]);
  expect(groups.map((g) => [g.valeur, ids(g.rows)])).toEqual([["Baisse", []], ["Maintien", []], ["Hausse", ["a", "d"]], ["Autre", ["b"]]]);
  expect(ids(silent)).toEqual(["c"]);
});

test("figures go from the lowest to the highest, « Autre » last", () => {
  const { groups } = groupAnswers({ type: "nombre" }, [row("a", { valeur: "Autre" }), row("b", { valeur: 64 }), row("c", { valeur: 60 }), row("d", { valeur: 64 })]);
  expect(groups.map((g) => [g.valeur, ids(g.rows)])).toEqual([[60, ["c"]], [64, ["b", "d"]], ["Autre", ["a"]]]);
});

const themes = [{ id: "eco", titre: "Économie", sous_themes: [{ questions: [{ id: "age", intitule: "Âge légal de départ", unite: "ans" }] }] }];
const fiche = (nom, reponse, mesures = []) => ({ nom, programme: { themes: { eco: { reponses: { age: reponse }, mesures } } } });
const index = buildIndex(
  [{ id: "a", nom: "Zoé Été", resume: { parti: { nom: "Parti A" } } }],
  themes,
  new Map([
    ["a", fiche("Zoé Été", { valeur: 60, precision: "Retraite à taux plein" })],
    ["b", fiche("Luc Noir", { non_communique: "2026-12-01" }, [{ intitule: "Retraites par points", detail: "Un système unique" }])],
  ]),
);

test("a search ignores accents and plurals, wants every word, and puts titles first", () => {
  expect(search(index, "ZOE ete").map((e) => e.path)).toContain("/c/a");
  expect(search(index, "retraites").map((e) => e.titre)).toEqual(["Retraites par points", "Âge légal de départ"]);
  expect(search(index, "retraite points")).toHaveLength(1);
  expect(search(index, "Luc âge")).toHaveLength(0); // an unanswered question is not a position
  expect(search(index, " ")).toEqual([]);
});

test("an excerpt is cut around the word that was found", () => {
  const text = `${"avant ".repeat(60)}nucléaire ${"après ".repeat(60)}`;
  const part = excerpt(text, "nucleaire");
  expect(part).toContain("nucléaire");
  expect(part.length).toBeLessThan(200);
});

const statement = (id, theme = "t") => ({ id, theme: { id: theme }, positions: { Baisse: "pour", 62.75: "contre" }, cas: { b: { position: null }, c: { position: "plutot-pour" } } });
const all = (ids, value) => Object.fromEntries(ids.map((id) => [id, value]));
const SIX = ["1", "2", "3", "4", "5", "6"];

test("a position comes from the grid, unless the fiche was read by hand; a silence is never filled", () => {
  const q = statement("1");
  expect(positionOf(q, { valeur: "Baisse" }, "a")).toBe("pour");
  expect(positionOf(q, { valeur: 62.75 }, "a")).toBe("contre");
  expect(positionOf(q, { valeur: "Baisse" }, "b")).toBeNull();
  expect(positionOf(q, { non_communique: "2026-12-01" }, "c")).toBe("plutot-pour");
  expect(positionOf(q, { non_communique: "2026-12-01" }, "a")).toBeNull();
});

test("agreement depends on the side, and a qualified position counts for less", () => {
  expect(agreement("plutot-pour", "pour")).toBe(1);
  expect(agreement("plutot-pour", "plutot-pour")).toBe(1);
  expect(agreement("pour", "plutot-pour")).toBeCloseTo(2 / 3);
  expect(agreement("contre", "plutot-pour")).toBeCloseTo(1 / 3);
  expect(agreement("plutot-contre", "pour")).toBe(0);
});

test("the score leaves out silences and « sans avis », halves « plutôt » and doubles a theme", () => {
  const questions = SIX.map((id) => statement(id, id === "6" ? "double" : "t"));
  const answers = { ...all(SIX, "pour"), 1: "sans-avis", 2: "plutot-pour" };
  const positions = { ...all(SIX, "pour"), 3: null, 6: "contre" };
  const result = compare(questions, answers, positions); // 2.5 of 3.5, plus 4 average subjects (0.9 each) half agreed
  expect(result).toMatchObject({ agreed: 3, compared: 4, score: 61, ranked: false });
  expect(result.rows.map((r) => r.state)).toEqual(["agree", "silent", "agree", "agree", "differ"]);
  expect(compare(questions, answers, positions, ["double"]).score).toBe(53); // 2.5 of 4.5, the average being 1.1
});

test("a complete agreement weighs more over many subjects than over a few", () => {
  const many = Array.from({ length: 20 }, (_, i) => String(i + 1));
  const over = (n) => compare(many.map((id) => statement(id)), all(many, "pour"), all(many.slice(0, n), "pour")).score;
  expect([over(20), over(8)]).toEqual([92, 83]); // the two figures quoted in METHODOLOGIE.md
});

test("a candidate with too few common subjects is not ranked, close scores are not told apart", () => {
  const results = [
    { id: "a", score: 78, ranked: true },
    { id: "b", score: 100, ranked: false },
    { id: "c", score: 80, ranked: true },
    { id: "d", score: 77, ranked: true },
  ];
  expect(rank(results).map((r) => r.id)).toEqual(["c", "a", "d"]);
  expect(leaders(results).map((r) => r.id)).toEqual(["a", "c"]);
  expect(leaders([])).toEqual([]);
});
