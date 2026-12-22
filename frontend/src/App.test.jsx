import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, expect, test } from "vitest";

import App from "./App.jsx";
import { activeCandidatures, journal, loadActiveFiches, sondages } from "./content.js";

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

beforeAll(async () => {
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
  window.location.hash = "/";
});

test("the register links every active candidature to its fiche, in alphabetical order", async () => {
  await open("/");
  const links = [...document.querySelectorAll(".register a")];
  expect(links.map((a) => a.getAttribute("href"))).toEqual(activeCandidatures.map((c) => `#/c/${c.id}`));
  expect(screen.getByRole("heading", { name: "Dernières mises à jour" })).toBeInTheDocument();
});

test("a withdrawn candidature keeps its fiche as an archive, outside the comparator", async () => {
  await open("/");
  expect(document.querySelector('.link-list a[href="#/c/ruffin"]')).toHaveTextContent("François Ruffin");
  await open("/c/ruffin");
  expect(await screen.findByText(/^Candidature retirée\s: cette fiche est une archive/)).toBeInTheDocument();
  await open("/comparer/economie");
  expect(screen.queryByRole("button", { name: "François Ruffin" })).not.toBeInTheDocument();
});

test("a fiche shows the programme, names the page and opens a source sheet", async () => {
  await open("/c/melenchon");
  expect(screen.getByRole("heading", { level: 1, name: "Jean-Luc Mélenchon" })).toBeInTheDocument();
  expect(document.title).toMatch(/^Jean-Luc Mélenchon\s: programme/);
  fireEvent.click(document.querySelector(".refs"));
  const sheet = document.querySelector("dialog.source-sheet");
  expect(within(sheet).getAllByRole("link")[0]).toHaveAttribute("href", expect.stringMatching(/^https:/));
  fireEvent.click(within(sheet).getByRole("button", { name: "Fermer" }));
  expect(document.querySelector("dialog")).toBeNull();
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
  const sixty = within(question).getByText("60 ans", { selector: ".positions dt" });
  expect(within(sixty.parentElement).getByRole("link", { name: "Jean-Luc Mélenchon" })).toHaveAttribute("href", "#/c/melenchon/programme/economie");
});

test("the selection lives in the address and puts up to three candidates side by side", async () => {
  await open("/comparer/economie?avec=le-pen,melenchon");
  const names = [...document.getElementById("age-legal").querySelectorAll(".side-by-side dt")].map((n) => n.textContent);
  expect(names).toEqual(["Marine Le Pen", "Jean-Luc Mélenchon"]);
  fireEvent.click(screen.getByRole("button", { name: "Édouard Philippe" }));
  await waitFor(() => expect(window.location.hash).toBe("#/comparer/economie?avec=le-pen,melenchon,philippe"));
  expect(screen.getByRole("link", { name: "Écologie" })).toHaveAttribute("href", "#/comparer/ecologie?avec=le-pen,melenchon,philippe");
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

test("an unknown address says so", async () => {
  await open("/c/inconnu");
  expect(screen.getByRole("heading", { name: "Page introuvable" })).toBeInTheDocument();
});
