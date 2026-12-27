import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";

import App from "./App.jsx";
import { activeCandidatures, journal, loadActiveFiches, quiz, sondages, themes } from "./content.js";
import { compare, leaders, positionOf } from "./quiz.js";

/** Opens an address the way a visitor does, and waits for the fiche to be there. */
async function open(hash) {
  cleanup();
  window.location.hash = hash;
  let view;
  await act(async () => {
    view = render(<App />);
  });
  return view;
}

const stored = new Map();

beforeAll(async () => {
  // Recent versions of Node hide the storage of jsdom behind their own, which is off by default.
  vi.stubGlobal("localStorage", {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
    removeItem: (key) => stored.delete(key),
  });
  // Not implemented by jsdom.
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  await loadActiveFiches();
});
beforeEach(() => {
  stored.clear();
  window.location.hash = "/";
});

test("the wall links every active candidature to its fiche, in alphabetical order", async () => {
  await open("/");
  const links = [...document.querySelectorAll(".wall a")];
  expect(links.map((a) => a.getAttribute("href"))).toEqual(activeCandidatures.map((c) => `#/c/${c.id}`));
  expect(screen.getByRole("heading", { name: "Dernières mises à jour" })).toBeInTheDocument();
});

test("every panel draws the same grid, and fills the cells of the questions answered", async () => {
  await open("/");
  const panels = [...document.querySelectorAll(".panel")];
  const shape = (panel) => [...panel.querySelectorAll(".cells")].map((row) => row.children.length);
  panels.forEach((panel, i) => {
    expect(shape(panel)).toEqual(themes.map((t) => t.sous_themes.flatMap((st) => st.questions).length));
    expect(panel.querySelectorAll(".is-on")).toHaveLength(activeCandidatures[i].resume.reponses);
  });
});

test("a withdrawn candidature keeps its fiche as an archive, outside the comparator", async () => {
  await open("/");
  expect(document.querySelector('.link-list a[href="#/c/ruffin"]')).toHaveTextContent("François Ruffin");
  await open("/c/ruffin");
  expect(await screen.findByText(/^Candidature retirée\s: cette fiche est une archive/)).toBeInTheDocument();
  await open("/comparer/economie");
  expect(screen.queryByRole("checkbox", { name: "François Ruffin", hidden: true })).not.toBeInTheDocument();
});

test("a fiche shows the programme, names the page and opens a source sheet", async () => {
  await open("/c/melenchon");
  expect(screen.getByRole("heading", { level: 1, name: "Jean-Luc Mélenchon" })).toBeInTheDocument();
  expect(document.title).toMatch(/^Jean-Luc Mélenchon\s: programme/);
  fireEvent.click(document.querySelector(".refs"));
  const sheet = document.querySelector("dialog[open]");
  expect(within(sheet).getAllByRole("link")[0]).toHaveAttribute("href", expect.stringMatching(/^https:/));
  fireEvent.click(within(sheet).getByRole("button", { name: "Fermer" }));
  expect(document.querySelector("dialog[open]")).toBeNull();
});

test("every tab of every fiche renders, archives included", async () => {
  const { candidatures } = await import("./content.js");
  const { TABS } = await import("./Fiche.jsx");
  for (const c of candidatures) {
    for (const [tab] of TABS) {
      await open(`/c/${c.id}/${tab}`);
      expect(await screen.findByRole("heading", { level: 1, name: c.nom })).toBeInTheDocument();
    }
  }
}, 60_000);

test("an address with a theme opens that theme of the programme", async () => {
  await open("/c/le-pen/programme/social");
  expect(document.getElementById("social").open).toBe(true);
  expect(document.getElementById("economie").open).toBe(false);
});

test("the comparator groups the candidates by position, with today's figure", async () => {
  await open("/comparer/economie");
  const question = document.getElementById("age-legal");
  expect(within(question).getByText("Aujourd’hui")).toBeInTheDocument();
  const sixty = within(question).getByText("60 ans", { selector: ".positions dt *" });
  expect(within(sixty.closest(".positions > div")).getByRole("link", { name: "Jean-Luc Mélenchon" })).toHaveAttribute("href", "#/c/melenchon/programme/economie");
});

test("the selection lives in the address and puts up to three candidates side by side", async () => {
  await open("/comparer/economie?avec=le-pen,melenchon");
  const names = [...document.getElementById("age-legal").querySelectorAll(".side-by-side dt")].map((n) => n.textContent);
  expect(names).toEqual(["Marine Le Pen", "Jean-Luc Mélenchon"]);
  fireEvent.click(screen.getByRole("button", { name: /^Choisir les candidats comparés/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Édouard Philippe" }));
  await waitFor(() => expect(window.location.hash).toBe("#/comparer/economie?avec=le-pen,melenchon,philippe"));
  expect(screen.getByRole("link", { name: "Écologie" })).toHaveAttribute("href", "#/comparer/ecologie?avec=le-pen,melenchon,philippe");
});

test("a tap answers the quiz and opens the next statement, the answers survive a reload and can be erased", async () => {
  await open("/quiz");
  fireEvent.click(screen.getByRole("link", { name: "Commencer" }));
  expect(await screen.findByRole("heading", { level: 1, name: quiz[0].enonce })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Plutôt pour" }));
  expect(await screen.findByRole("heading", { level: 1, name: quiz[1].enonce })).toBeInTheDocument();
  await open("/quiz/1");
  expect(screen.getByRole("button", { name: "Plutôt pour" })).toHaveAttribute("aria-pressed", "true");
  await open("/quiz/resultat");
  expect(screen.getByRole("heading", { name: "Pas encore de résultat" })).toBeInTheDocument();
  await open("/quiz");
  expect(screen.getByRole("link", { name: "Reprendre à la question 2" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Effacer mes réponses" }));
  expect(localStorage.getItem("quiz")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
  expect(screen.getByRole("link", { name: "Reprendre à la question 2" })).toBeInTheDocument();
});

test("whoever answers like a candidate finds that candidate first, whatever the order of the fiches", async () => {
  const fiches = await loadActiveFiches();
  const positions = (c) =>
    Object.fromEntries(quiz.map((q) => [q.id, positionOf(q, fiches.get(c.id).programme.themes[q.theme.id].reponses[q.id], c.id)]));
  const everyone = activeCandidatures.map((c) => ({ c, positions: positions(c) }));
  for (const { c, positions: mine } of everyone) {
    const results = everyone.map((other) => ({ id: other.c.id, ...compare(quiz, mine, other.positions) }));
    const own = results.find((r) => r.id === c.id);
    if (own.ranked) expect(leaders(results).map((r) => r.id)).toContain(c.id);
  }
});

test("the result names the closest candidate and opens the sourced answers behind the score", async () => {
  const fiches = await loadActiveFiches();
  const melenchon = (q) => positionOf(q, fiches.get("melenchon").programme.themes[q.theme.id].reponses[q.id], "melenchon") ?? "sans-avis";
  localStorage.setItem("quiz", JSON.stringify({ answers: Object.fromEntries(quiz.map((q) => [q.id, melenchon(q)])), doubled: ["inconnu"] }));
  await open("/quiz/resultat");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Au plus près de vos réponses Jean-Luc Mélenchon");
  expect(screen.getByText(/Ce n’est pas une consigne de vote/)).toBeInTheDocument();
  expect(document.querySelectorAll(".quiz-results li")).toHaveLength(activeCandidatures.length);
  await open("/quiz/melenchon");
  expect(screen.queryByRole("heading", { name: "Pas d’accord avec vous" })).not.toBeInTheDocument();
  expect(document.querySelectorAll(".fold .refs").length).toBeGreaterThan(10);
});

test("the poll page ranks averages and keeps a table of every poll", async () => {
  await open("/sondages");
  expect(screen.getByRole("heading", { name: "Moyenne sur 30 jours" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /plus anciens$/ }));
  expect(screen.getAllByRole("table", { hidden: true })).toHaveLength(sondages.sondages.length);
  expect(screen.getAllByText("<1").length).toBeGreaterThan(0); // a published « moins de 1 % » is never shown as 0
});

test("the arrow keys read the polls of the chart one by one", async () => {
  await open("/c/le-pen/popularite");
  const chart = screen.getByRole("img", { name: /Intentions de vote pour Marine Le Pen/ });
  fireEvent.keyDown(chart, { key: "ArrowRight" });
  expect(screen.getByText(/Moyenne sur 30 jours à cette date/)).toBeInTheDocument();
  expect(document.querySelectorAll(".trend-dot.is-active")).toHaveLength(1);
});

test("a search finds positions and links to them", async () => {
  await open("/recherche");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "nucléaire" } });
  expect(await screen.findByRole("heading", { name: "Positions et mesures" })).toBeInTheDocument();
  expect(document.querySelector('.results a[href="#/comparer/ecologie/nucleaire"]')).not.toBeNull();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzzz" } });
  expect(await screen.findByText(/Aucun résultat/)).toBeInTheDocument();
});

test("the search field takes the focus each time the search opens", async () => {
  await open("/recherche");
  fireEvent.click(screen.getByRole("link", { name: "Méthode" }));
  await waitFor(() => expect(document.title).toMatch(/^Méthode/));
  fireEvent.click(screen.getByRole("link", { name: "Recherche" }));
  await waitFor(() => expect(screen.getByRole("searchbox")).toHaveFocus());
});

test("the method page renders the charter, the balance table and the whole journal", async () => {
  await open("/methodo");
  expect(screen.getByText("Qui a une fiche")).toBeInTheDocument();
  expect(screen.getByText("Testés en sondage, sans fiche")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Taille des fiches" }).querySelectorAll("tbody tr")).toHaveLength(activeCandidatures.length);
  expect(document.querySelectorAll(".journal li")).toHaveLength(journal.length);
});

test("a long text is cut at a word and opens with « Lire la suite »", async () => {
  await open("/c/le-pen");
  const more = screen.getAllByRole("button", { name: "Lire la suite" })[0];
  const text = more.closest(".prose");
  const length = text.textContent.length;
  fireEvent.click(more);
  expect(more).toHaveAttribute("aria-expanded", "true");
  expect(more).toHaveTextContent("Réduire");
  expect(text.textContent.length).toBeGreaterThan(length);
});

test("the reply of a candidate is never cut", async () => {
  await open("/c/le-pen/controverses");
  const replies = screen.getAllByText(/^Sa réponse/).map((label) => label.nextElementSibling);
  expect(replies.length).toBeGreaterThan(0);
  for (const reply of replies) expect(reply).not.toHaveTextContent("Lire la suite");
});

test("an unknown address says so", async () => {
  await open("/c/inconnu");
  expect(screen.getByRole("heading", { name: "Page introuvable" })).toBeInTheDocument();
});
