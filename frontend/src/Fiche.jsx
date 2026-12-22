import { ArrowLeft } from "lucide-react";
import { use, useEffect, useRef } from "react";

import TrendChart from "./TrendChart.jsx";
import { QUESTION_COUNT, isActive, journal, loadFiche, themes } from "./content.js";
import { fmtDate, fmtNumber, fmtPct, plural } from "./format.js";
import { Journal } from "./Methodo.jsx";
import { WINDOW_DAYS, candidatePolls } from "./polls.js";
import { Link, href, useTopOnChange } from "./router.jsx";
import { Fold, OrigineBadge, Prose, Refs, ReportLink, STATUT_CANDIDATURE, Section, SourceDetails, TabBar, Texte } from "./ui.jsx";

export const TABS = [
  ["programme", "Programme"],
  ["popularite", "Popularité"],
  ["histoire", "Histoire"],
  ["perception", "Perception"],
  ["controverses", "Controverses"],
  ["sources", "Sources"],
];

const STATUT_JUDICIAIRE = {
  "aucune-procedure": "Aucune poursuite pénale",
  enquete: "Procédure en cours",
  "mise-en-examen": "Mise en examen",
  "renvoi-tribunal": "Renvoi devant un tribunal",
  "condamnation-premiere-instance": "Condamnation en première instance",
  "appel-en-cours": "Appel en cours",
  "pourvoi-en-cassation": "Condamnation en appel, pourvoi en cassation en cours",
  "condamnation-definitive": "Condamnation définitive",
  "relaxe-ou-non-lieu": "Relaxe ou non-lieu",
  "classement-sans-suite": "Classement sans suite",
};

const AVIS_TYPE = { sondage: "Sondage", organisation: "Organisation", presse: "Presse", personnalite: "Personnalité" };

export function answerText(question, reponse) {
  if (reponse.non_communique) return null;
  return question.type === "nombre" && reponse.valeur !== "Autre" ? `${fmtNumber(reponse.valeur)} ${question.unite}` : reponse.valeur;
}

/** One answer to a key question; shared with the comparator. */
export function Answer({ question, reponse, registry }) {
  const text = answerText(question, reponse);
  return (
    <div className="answer">
      {/* A free-text answer is prose; a figure or a choice stands on its own. */}
      {text === null ? (
        <p className="answer-none">Non communiqué à ce jour (vérifié le {fmtDate(reponse.non_communique)})</p>
      ) : question.type === "texte" ? (
        <Prose text={text} limit={200} sources={reponse.precision ? null : reponse.sources} registry={registry} />
      ) : (
        <p className="answer-value">{text}</p>
      )}
      {reponse.precision ? (
        <Prose text={reponse.precision} limit={160} sources={reponse.sources} registry={registry} />
      ) : question.type === "texte" ? null : (
        <Refs ids={reponse.sources} registry={registry} />
      )}
      {reponse.origine ? <OrigineBadge origine={reponse.origine} date={reponse.date} /> : null}
    </div>
  );
}

function Mesure({ mesure: m, registry }) {
  return (
    <article className="mesure">
      <h4>{m.intitule}</h4>
      <Prose text={m.detail} sources={m.sources} registry={registry} />
      {m.citation ? <blockquote>{m.citation}</blockquote> : null}
      {(m.chiffrages ?? []).map((ch) => (
        <p key={`${ch.auteur}-${ch.unite}`} className="chiffrage">
          <strong>
            {fmtNumber(ch.montant)} {ch.unite}
          </strong>{" "}
          selon {ch.auteur}
          {ch.precision ? ` (${ch.precision})` : ""} <Refs ids={ch.sources} registry={registry} />
        </p>
      ))}
      <OrigineBadge origine={m.origine} date={m.date} />
    </article>
  );
}

function SousTheme({ sousTheme, prog, registry }) {
  const mesures = prog.mesures.filter((m) => m.sous_theme === sousTheme.id);
  // A question left open but with a sourced remark keeps its own row; the others are listed together, never dropped.
  const silent = sousTheme.questions.filter((q) => prog.reponses[q.id].non_communique && !prog.reponses[q.id].precision);
  const spoken = sousTheme.questions.filter((q) => !silent.includes(q));
  return (
    <section className="sous-theme">
      <h3>{sousTheme.titre}</h3>
      <div className="sous-theme-body">
        {spoken.length ? (
          <dl className="answers">
            {spoken.map((q) => (
              <div key={q.id}>
                <dt>{q.intitule}</dt>
                <dd>
                  <Answer question={q} reponse={prog.reponses[q.id]} registry={registry} />
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {silent.length ? (
          <p className="silent">
            {/* One date for all of them: the oldest check. */}
            <strong>Non communiqué à ce jour :</strong> {silent.map((q) => q.intitule).join(" ; ")}. Vérifié le{" "}
            {fmtDate(silent.map((q) => prog.reponses[q.id].non_communique).sort()[0])}.
          </p>
        ) : null}
        {mesures.map((m) => (
          <Mesure key={m.intitule} mesure={m} registry={registry} />
        ))}
      </div>
    </section>
  );
}

function Programme({ fiche, themeId }) {
  const registry = fiche.sources;
  useEffect(() => {
    if (themeId) document.getElementById(themeId)?.scrollIntoView({ block: "start" });
  }, [themeId]);
  return (
    <>
      <Section title="État du programme">
        <Texte texte={fiche.programme.etat} registry={registry} />
      </Section>
      <Section title="Positions par thème">
        <div className="folds">
          {themes.map((theme) => {
            const prog = { mesures: [], ...fiche.programme.themes[theme.id] };
            const questions = theme.sous_themes.flatMap((st) => st.questions);
            const answered = questions.filter((q) => !prog.reponses[q.id].non_communique).length;
            return (
              <Fold
                key={theme.id}
                id={theme.id}
                level="h3"
                open={theme.id === themeId}
                title={theme.titre}
                note={`${answered}/${questions.length} réponses${prog.mesures.length ? `, ${plural(prog.mesures.length, "mesure")}` : ""}`}
              >
                {prog.resume ? <Texte texte={prog.resume} registry={registry} /> : null}
                {theme.sous_themes.map((st) => (
                  <SousTheme key={st.id} sousTheme={st} prog={prog} registry={registry} />
                ))}
              </Fold>
            );
          })}
        </div>
      </Section>
    </>
  );
}

function Popularite({ fiche }) {
  return (
    <>
      <Section title="Chiffres clés">
        <dl className="figures">
          {fiche.popularite.chiffres_cles.map((c) => (
            <div key={c.libelle}>
              <dt>{c.libelle}</dt>
              <dd>{c.valeur}</dd>
              <dd className="note">
                {fmtDate(c.date)} <Refs ids={c.sources} registry={fiche.sources} />
              </dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="Intentions de vote au 1er tour">
        <p className="note">
          Ligne : moyenne sur {WINDOW_DAYS} jours. Point : un sondage, avec un trait de son score le plus bas au plus haut.{" "}
          <Link to="/sondages">Tous les sondages</Link>
        </p>
        <TrendChart id={fiche.id} />
      </Section>
    </>
  );
}

function Timeline({ title, events, registry }) {
  return (
    <Section title={title}>
      <ol className="timeline">
        {events.map((e) => (
          <li key={`${e.date}-${e.titre}`}>
            <p className="timeline-date">{fmtDate(e.date)}</p>
            <div>
              <h3>{e.titre}</h3>
              <Prose text={e.texte} limit={200} sources={e.sources} registry={registry} />
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Histoire({ fiche }) {
  const { parti } = fiche;
  return (
    <>
      <Section title="Positionnement">
        <h3>Comment le parti se définit</h3>
        <Texte texte={parti.positionnement.auto_definition} registry={fiche.sources} />
        <h3>Classement par le ministère de l’Intérieur</h3>
        <Texte texte={parti.positionnement.nuance_ministere} registry={fiche.sources} />
      </Section>
      <Timeline title={`Le parcours : ${fiche.nom}`} events={fiche.histoire.candidat} registry={fiche.sources} />
      <Timeline title={`Le parti : ${parti.nom}`} events={fiche.histoire.parti} registry={fiche.sources} />
    </>
  );
}

function Perception({ fiche }) {
  if (!fiche.perception.length) return <p>Aucun baromètre ni avis recensé à ce jour.</p>;
  return fiche.perception.map((a) => (
    <Section key={`${a.auteur}-${a.date}`} title={a.auteur} aside={`${AVIS_TYPE[a.type]}, ${fmtDate(a.date)}`}>
      <Texte texte={a} registry={fiche.sources} />
    </Section>
  ));
}

function Controverses({ fiche }) {
  return (
    <>
      <p className="note">
        Même règle pour tous : une affaire figure ici si au moins deux médias d’éditeurs différents l’ont rapportée. La présomption
        d’innocence s’applique tant qu’il n’y a pas de condamnation définitive.
      </p>
      {fiche.controverses.length ? null : <p>Aucune controverse retenue à ce jour.</p>}
      {fiche.controverses.map((c) => (
        <Section key={c.titre} title={c.titre} aside={fmtDate(c.date)}>
          <p className="status">{STATUT_JUDICIAIRE[c.statut_judiciaire]}</p>
          <Prose text={c.faits} sources={c.sources} registry={fiche.sources} />
          <h3>Sa réponse</h3>
          <Prose text={c.reponse} />
          {c.citation ? <blockquote>{c.citation}</blockquote> : null}
        </Section>
      ))}
    </>
  );
}

function Sources({ fiche }) {
  const sources = Object.values(fiche.sources);
  return (
    <Section title={plural(sources.length, "source")}>
      <ul className="source-list">
        {sources.map((s) => (
          <li key={s.url}>
            <SourceDetails source={s} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

const PANELS = { programme: Programme, popularite: Popularite, histoire: Histoire, perception: Perception, controverses: Controverses, sources: Sources };

export default function Fiche({ candidature: c, tab, themeId }) {
  const fiche = use(loadFiche(c.id));
  const Panel = PANELS[tab];
  const body = useRef(null);
  useTopOnChange(body, tab);
  const { latest } = candidatePolls(c.id);
  const changes = journal.filter((e) => e.candidats?.includes(c.id)).slice(0, 3);

  return (
    <article className="page">
      <header className="fiche-head">
        <Link to="/" className="back">
          <ArrowLeft size={18} aria-hidden="true" /> Candidats
        </Link>
        <h1>{fiche.nom}</h1>
        <p className="fiche-party">
          {fiche.parti.nom}
          {fiche.parti.sigle ? ` (${fiche.parti.sigle})` : ""}
        </p>
        {isActive(c) ? null : <p className="status">Candidature retirée : cette fiche est une archive.</p>}
        <Texte texte={fiche.resume} registry={fiche.sources} />
        <dl className="facts is-grid">
          <div>
            <dt>Questions renseignées</dt>
            <dd className="num">
              {c.resume.reponses}/{QUESTION_COUNT}
            </dd>
          </div>
          {latest ? (
            <div>
              <dt>Sondages, {WINDOW_DAYS} jours</dt>
              <dd className="num">{fmtPct(latest.value)}</dd>
            </div>
          ) : null}
          <div>
            <dt>Statut</dt>
            <dd>{STATUT_CANDIDATURE[c.statut]}</dd>
          </div>
          <div>
            <dt>Fiche mise à jour</dt>
            <dd>{fmtDate(fiche.maj)}</dd>
          </div>
        </dl>
        {isActive(c) ? (
          <Link to="/comparer" query={{ avec: c.id }} className="compare-link">
            Comparer avec un autre candidat
          </Link>
        ) : null}
      </header>
      <div ref={body} className="fiche-body">
        <TabBar label="Rubriques de la fiche" items={TABS.map(([key, label]) => ({ href: href(`/c/${fiche.id}/${key}`), label, current: key === tab }))} />
        <div className="fiche-panel">
          <Panel fiche={fiche} themeId={themeId} />
        </div>
      </div>
      <footer className="fiche-foot">
        {changes.length ? (
          <Section title="Ce qui a changé dans cette fiche">
            <Journal entries={changes} />
          </Section>
        ) : null}
        <ReportLink subject={`${fiche.nom}, ${TABS.find(([key]) => key === tab)[1]}`} />
      </footer>
    </article>
  );
}
