import { Search } from "lucide-react";
import { use, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { candidatures, loadActiveFiches, themes } from "./content.js";
import { plural } from "./format.js";
import { Link, replaceRoute } from "./router.jsx";
import { buildIndex, excerpt, search, terms } from "./search.js";
import { PageTitle, Section } from "./ui.jsx";

const GROUPS = [
  ["candidat", "Candidats"],
  ["question", "Questions du comparateur"],
  ["position", "Positions et mesures"],
];
const PAGE = 30;
const EXAMPLES = ["retraite", "nucléaire", "logement", "Ukraine"];

function Results({ group, title, hits, query }) {
  const [all, setAll] = useState(false);
  if (!hits.length) return null;
  return (
    <Section title={title} aside={plural(hits.length, "résultat")}>
      <ul className="results">
        {hits.slice(0, all ? undefined : PAGE).map((e, i) => (
          <li key={`${group}-${i}`}>
            <Link to={e.path}>{e.nom ? `${e.nom} : ${e.titre}` : e.titre}</Link>
            {e.texte ? <p className="note">{excerpt(e.texte, query)}</p> : null}
          </li>
        ))}
      </ul>
      {all || hits.length <= PAGE ? null : (
        <button type="button" className="button" onClick={() => setAll(true)}>
          Afficher les {hits.length - PAGE} autres
        </button>
      )}
    </Section>
  );
}

export default function Recherche({ q }) {
  const fiches = use(loadActiveFiches());
  const index = useMemo(() => buildIndex(candidatures, themes, fiches), [fiches]);
  const [text, setText] = useState(q);
  const query = useDeferredValue(text);
  const hits = useMemo(() => search(index, query), [index, query]);
  const input = useRef(null);

  useEffect(() => {
    if (!q) input.current.focus({ preventScroll: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- only when the page opens
  // The address follows the field, so that « back » returns to the results and a search can be shared.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (text !== q && window.location.hash.startsWith("#/recherche")) replaceRoute("/recherche", { q: text });
    }, 300);
    return () => clearTimeout(timer);
  }, [text, q]);

  const empty = terms(query).length === 0;
  return (
    <div className="page">
      <PageTitle title="Rechercher dans les programmes">
        <div className="search-field" role="search">
          <Search size={22} aria-hidden="true" />
          <input
            ref={input}
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Un mot, un thème, un nom"
            aria-label="Rechercher un mot, un thème ou un nom"
            autoComplete="off"
            enterKeyHint="search"
          />
        </div>
        <p className="note" role="status">
          {empty ? "Dans les réponses et les mesures des candidats en lice." : hits.length ? plural(hits.length, "résultat") : `Aucun résultat pour « ${query.trim()} ».`}
        </p>
        {empty ? (
          <div className="chips" role="group" aria-label="Exemples de recherche">
            {EXAMPLES.map((e) => (
              <button key={e} type="button" className="chip" onClick={() => setText(e)}>
                {e}
              </button>
            ))}
          </div>
        ) : null}
      </PageTitle>
      {empty ? (
        <Section title="Par thème">
          <ul className="theme-list">
            {themes.map((t) => (
              <li key={t.id}>
                <Link to={`/comparer/${t.id}`}>{t.titre}</Link>
              </li>
            ))}
          </ul>
        </Section>
      ) : (
        GROUPS.map(([group, title]) => <Results key={`${group}-${query}`} group={group} title={title} hits={hits.filter((h) => h.kind === group)} query={query} />)
      )}
    </div>
  );
}
