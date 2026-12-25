import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const FICHES = resolve(import.meta.dirname, "../content/candidatures");
const THEMES = resolve(import.meta.dirname, "../content/themes.json");
const INDEX_ID = "virtual:fiches";

/** What the lists need from a fiche, so that they never load the fiche itself. */
function summary(fiche, grid) {
  const themes = Object.values(fiche.programme.themes);
  const { sources, ...body } = fiche;
  const words = (node, key) => {
    if (typeof node === "string") return ["sources", "date", "id", "origine"].includes(key) ? 0 : node.split(/\s+/).length;
    if (Array.isArray(node)) return node.reduce((n, v) => n + words(v, key), 0);
    if (node && typeof node === "object") return Object.entries(node).reduce((n, [k, v]) => n + words(v, k), 0);
    return 0;
  };
  // One string per theme, one character per key question, in the order of the grid: 1 when the candidate has answered it.
  const grille = grid.map((t) =>
    t.sous_themes
      .flatMap((st) => st.questions)
      .map((q) => (fiche.programme.themes[t.id].reponses[q.id].non_communique ? 0 : 1))
      .join(""),
  );
  return {
    id: fiche.id,
    maj: fiche.maj,
    parti: { nom: fiche.parti.nom, sigle: fiche.parti.sigle },
    grille,
    reponses: grille.join("").replaceAll("0", "").length,
    mesures: themes.reduce((n, t) => n + (t.mesures?.length ?? 0), 0),
    controverses: fiche.controverses.length,
    sources: Object.keys(sources).length,
    mots: words(body),
  };
}

/** `virtual:fiches`: one light summary per fiche, computed from content/ at build time. */
function ficheIndex() {
  return {
    name: "fiche-index",
    resolveId: (id) => (id === INDEX_ID ? `\0${INDEX_ID}` : null),
    load(id) {
      if (id !== `\0${INDEX_ID}`) return null;
      const files = readdirSync(FICHES).filter((f) => f.endsWith(".json")).map((f) => join(FICHES, f));
      [...files, THEMES].forEach((f) => this.addWatchFile(f));
      const read = (f) => JSON.parse(readFileSync(f, "utf8"));
      const { themes } = read(THEMES);
      return `export default ${JSON.stringify(files.map((f) => summary(read(f), themes)))}`;
    },
  };
}

/** Writes the list of built files into sw.js, and a version that changes only when one of them does. */
function precache() {
  let outDir;
  return {
    name: "sw-precache",
    apply: "build",
    configResolved: (config) => {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && !["sw.js", "og.png"].includes(f.name))
        .map((f) => join(f.parentPath, f.name))
        .sort();
      const hash = createHash("sha256");
      files.forEach((f) => hash.update(readFileSync(f)));
      const urls = files.map((f) => relative(outDir, f).split(sep).join("/")).map((f) => (f === "index.html" ? "./" : f));
      const sw = join(outDir, "sw.js");
      writeFileSync(
        sw,
        readFileSync(sw, "utf8").replace('"__VERSION__"', JSON.stringify(hash.digest("hex").slice(0, 12))).replace('["__PRECACHE__"]', JSON.stringify(urls)),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), ficheIndex(), precache()],
  server: {
    // content/ and METHODOLOGIE.md live one level up, next to the Python checks.
    fs: { allow: [".."] },
  },
  test: {
    environment: "jsdom",
    globals: true,
  },
});
