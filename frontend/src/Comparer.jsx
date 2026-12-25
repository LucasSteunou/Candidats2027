import { ChevronDown } from "lucide-react";
import { use, useEffect, useRef, useState } from "react";

import { Answer, answerText } from "./Fiche.jsx";
import { activeCandidatures, loadActiveFiches, reperesSources, themes } from "./content.js";
import { fmtNumber, plural } from "./format.js";
import { groupAnswers } from "./positions.js";
import { Link, href, replaceRoute, useTopOnChange } from "./router.jsx";
import { Cells, Fold, Name, PageTitle, Prose, Refs, ReportLink, Section, Sheet, TabBar } from "./ui.jsx";

const SIDE_BY_SIDE = 3; // up to three candidates, full answers fit next to each other
const LIST = new Intl.ListFormat("fr");

/** Where things stand today, from an official source: the reference a proposal is read against. */
function Repere({ repere: r }) {
  return (
    <p className="repere">
      <span>{r.question ? "Aujourd’hui" : r.titre}</span>{" "}
      <strong className="poster">
        {r.affichage ?? fmtNumber(r.valeur)} {r.unite}
      </strong>{" "}
      <span className="note">
        {r.periode}. {r.precision} <Refs ids={r.sources} registry={reperesSources} />
      </span>
    </p>
  );
}

function Names({ rows, themeId }) {
  return (
    <ul className="names">
      {rows.map(({ c }) => (
        <li key={c.id}>
          <Link to={`/c/${c.id}/programme/${themeId}`}>
            <Name nom={c.nom} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** All the candidates: who holds which position, then the details in a fold. */
function Positions({ question, rows, themeId }) {
  const { groups, texts, silent } = groupAnswers(question, rows);
  const detailed = rows.filter((r) => !r.reponse.non_communique || r.reponse.precision);
  return (
    <>
      {groups.length ? (
        <dl className="positions">
          {groups.map(({ valeur, rows: members }) => (
            <div key={valeur} className={members.length ? undefined : "is-empty"}>
              <dt>
                <span className="poster">{answerText(question, { valeur })}</span>
                {question.type === "choix" ? <Cells answers={"1".repeat(members.length) || "0"} /> : null}
              </dt>
              <dd>{members.length ? <Names rows={members} themeId={themeId} /> : "Aucun candidat"}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {texts.length ? (
        <dl className="positions is-text">
          {texts.map(({ c, reponse, registry }) => (
            <div key={c.id}>
              <dt>
                <Link to={`/c/${c.id}/programme/${themeId}`} className="poster">
                  <Name nom={c.nom} />
                </Link>
              </dt>
              <dd>
                <Prose text={reponse.valeur} limit={160} sources={reponse.sources} registry={registry} />
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {silent.length ? (
        <p className="silent">
          <i className="cell" aria-hidden="true" />
          <strong>Non communiqué à ce jour :</strong> {silent.map((r) => r.c.nom).join(", ")}.
        </p>
      ) : null}
      {detailed.length ? (
        <Fold title="Précisions, origine et sources" note={plural(detailed.length, "candidat")} className="is-quiet">
          <dl className="answers">
            {detailed.map(({ c, reponse, registry }) => (
              <div key={c.id}>
                <dt>{c.nom}</dt>
                <dd>
                  <Answer question={question} reponse={reponse} registry={registry} />
                </dd>
              </div>
            ))}
          </dl>
        </Fold>
      ) : null}
    </>
  );
}

function SideBySide({ question, rows }) {
  return (
    <dl className="side-by-side" style={{ "--columns": rows.length }}>
      {rows.map(({ c, reponse, registry }) => (
        <div key={c.id}>
          <dt className="poster">
            <Name nom={c.nom} />
          </dt>
          <dd>
            <Answer question={question} reponse={reponse} registry={registry} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The choice of the candidates, in a sheet opened from the row of tabs, which stays at hand all along the page. */
function Picker({ selected, onChange }) {
  const [open, setOpen] = useState(selected.length === 1); // coming from a fiche: the second candidate is still to be chosen
  const total = activeCandidatures.length;
  const toggle = (c) => onChange(selected.includes(c) ? selected.filter((s) => s !== c) : [...selected, c]);
  return (
    <>
      <button type="button" className="picker-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="visually-hidden">Choisir les candidats comparés : </span>
        {selected.length ? `${selected.length} sur ${total}` : `${total} candidats`}
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      <Sheet open={open} title="Candidats comparés" onClose={() => setOpen(false)}>
        <p className="note">Jusqu’à {SIDE_BY_SIDE} candidats, les réponses s’affichent côte à côte. Sans choix, tous sont comparés.</p>
        <ul className="picker">
          {activeCandidatures.map((c) => (
            <li key={c.id}>
              <label>
                <input type="checkbox" checked={selected.includes(c)} onChange={() => toggle(c)} />
                <span className="poster">
                  <Name nom={c.nom} />
                </span>
              </label>
            </li>
          ))}
        </ul>
        <div className="sheet-foot">
          <button type="button" className="button is-main" onClick={() => setOpen(false)}>
            Voir les réponses
          </button>
          {selected.length ? (
            <button type="button" className="button" onClick={() => onChange([])}>
              Tout décocher
            </button>
          ) : null}
        </div>
      </Sheet>
    </>
  );
}

export default function Comparer({ theme, questionId, avec }) {
  const fiches = use(loadActiveFiches());
  const body = useRef(null);
  useTopOnChange(body, theme.id);
  useEffect(() => {
    if (questionId) document.getElementById(questionId)?.scrollIntoView({ block: "start" });
  }, [questionId]);

  const wanted = (avec ?? "").split(",");
  const selected = activeCandidatures.filter((c) => wanted.includes(c.id));
  const shown = selected.length ? selected : activeCandidatures;
  const select = (list) => replaceRoute(`/comparer/${theme.id}`, { avec: list.map((c) => c.id).join(",") });
  const general = theme.reperes.filter((r) => !r.question);

  return (
    <div className="page">
      <PageTitle title="Comparer les positions">
        <p className="lead">{selected.length ? LIST.format(selected.map((c) => c.nom)) : "Qui propose quoi, question par question."}</p>
      </PageTitle>
      <div ref={body} className="with-tabs">
        <TabBar
          label="Thèmes"
          lead={<Picker selected={selected} onChange={select} />}
          items={themes.map((t) => ({ href: href(`/comparer/${t.id}`, { avec }), label: t.court, current: t.id === theme.id }))}
        />
        <div className="with-tabs-panel compare">
          <h2 className="theme-title">{theme.titre}</h2>
          {general.length ? (
            <section className="reperes" aria-label="Repères chiffrés">
              {general.map((r) => (
                <Repere key={r.id} repere={r} />
              ))}
            </section>
          ) : null}
          {theme.sous_themes.map((st) => (
            <Section key={st.id} title={st.titre} level="h3">
              {st.questions.map((q) => {
                const rows = shown.map((c) => {
                  const fiche = fiches.get(c.id);
                  return { c, reponse: fiche.programme.themes[theme.id].reponses[q.id], registry: fiche.sources };
                });
                const repere = theme.reperes.find((r) => r.question === q.id);
                return (
                  <article key={q.id} id={q.id} className="question">
                    <h4>{q.intitule}</h4>
                    {q.aide ? <p className="note">{q.aide}</p> : null}
                    {repere ? <Repere repere={repere} /> : null}
                    {shown.length <= SIDE_BY_SIDE ? (
                      <SideBySide question={q} rows={rows} />
                    ) : (
                      <Positions question={q} rows={rows} themeId={theme.id} />
                    )}
                  </article>
                );
              })}
            </Section>
          ))}
          <ReportLink subject={`Comparateur, ${theme.titre}`} />
        </div>
      </div>
    </div>
  );
}
