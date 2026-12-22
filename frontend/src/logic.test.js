import { expect, test } from "vitest";

import { fmtDate, fmtNumber, plain, typo } from "./format.js";
import { pollMeans, rollingAverage, windowAverage } from "./polls.js";
import { groupAnswers } from "./positions.js";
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
