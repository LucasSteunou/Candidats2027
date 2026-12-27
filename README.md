# Présidentielle 2027

Mobile app (static PWA) presenting the 2027 French presidential candidacies on an identical, fully sourced grid: programme, polls, history, perception, controversies. All user-facing content is in French. The objectivity rules are in [METHODOLOGIE.md](METHODOLOGIE.md), and most are enforced by tests.

## Layout

- `content/`: the data, as JSON. `perimetre.json` (who has a fiche and why), `themes.json` (the shared grid of themes and key questions), `sondages.json` (polls), `quiz.json` (statements of the quiz, and what each answer of the grid means for them), `journal.json` (the change log shown in the app), `candidatures/<id>.json` (one fiche per candidate).
- `tools/content.py`: pydantic models and the charter checks. `tools/check_links.py` checks that cited URLs still answer. `tools/check_quotes.py` checks that every « quote » of a fiche appears word for word in one of its cited sources.
- `tests/`: runs the charter checks on the real content, plus one failing case per rule.
- `frontend/`: Vite + React PWA. It imports `content/` directly at build time, so there is no API and no export step.
  - `vite.config.js` computes a light summary of every fiche for the lists (`virtual:fiches`), and writes the list of built files into the service worker, so the whole site works offline after one visit. The fiches themselves are loaded on demand.
  - `src/content.js` (data), `polls.js`, `positions.js`, `quiz.js`, `search.js`, `format.js` (logic, tested in `logic.test.js`), `router.jsx` (addresses after `#`), one file per screen, `ui.jsx` (shared components).
  - Design tokens are in `src/tokens.css`. The colour of a page says which section is open, never who a candidate is. The rules are in [DESIGN.md](DESIGN.md).
- `RETOURS.md`: log of error reports and what was done about them.

## Setup

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cd frontend && npm ci
```

## Everyday commands

```bash
.venv/bin/python -m pytest              # charter checks on content/
.venv/bin/python -m tools.check_links   # dead links (slow on purpose: 2 s per host)
.venv/bin/python -m tools.check_quotes le-pen   # quotes of one fiche against its sources (cached in .cache/)
cd frontend && npm run dev              # app at http://localhost:5173
cd frontend && npm test && npm run build
```

Every push and pull request runs both test suites and the build. Pushing to `main` then deploys `frontend/dist` to GitHub Pages, only if they pass (`.github/workflows/deploy.yml`).

## Adding or updating a fiche

1. Write `content/candidatures/<id>.json`. The `id` must exist in `perimetre.json`.
2. Run `pytest` until it passes. It rejects unsourced claims, missing questions, evaluative wording outside quotes, and controversies with fewer than two independent sources.
3. Run `check_quotes` on it and fix every quote reported as « introuvable ».
4. If `pytest` says that a position of the quiz has to be read again, update `content/quiz.json`: `position` and the `extrait` of the fiche that justifies it, or `null` when the text does not settle it.
5. Add a line at the top of `content/journal.json`.
6. Review the fiche in the app (`npm run dev`).

## Weekly updates

- A Claude Code cloud routine runs `/maj-hebdo` every Monday at 07:00 UTC: new polls, perimeter, dead links and a news watch, delivered as a pull request. Merging it publishes the site.
- `/maj-fiche <id>` updates one fiche, `/maj-sondages` adds new polls (`.claude/commands/`). Known deadlines and thin fiches are tracked in `SUIVI.md`.
- `.venv/bin/python -m tools.check_links content/candidatures/<id>.json` checks a single file.

## Notes

- Party and campaign websites can ban fast scrapers. Space out requests, or use the Wayback Machine for documents.
- If the project folder was downloaded through a browser, macOS quarantines the native binaries in `node_modules` (esbuild, rollup) and Vite hangs. Fix it with `rm -rf frontend/node_modules && npm ci`.
