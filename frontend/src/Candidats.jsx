import { ChevronRight } from "lucide-react";

import { QUESTION_COUNT, activeCandidatures, journal, perimetre, withdrawnCandidatures } from "./content.js";
import { fmtLongDate, fmtPct, fmtTimestamp } from "./format.js";
import { Journal } from "./Methodo.jsx";
import { WINDOW_DAYS, candidatePolls, latestPollDate } from "./polls.js";
import { Link } from "./router.jsx";
import { PageTitle, Section } from "./ui.jsx";

const DAY = 86_400_000;

function Calendar() {
  const { premier_tour, second_tour } = perimetre.scrutin;
  const days = Math.ceil((Date.parse(premier_tour) - Date.now()) / DAY);
  return (
    <dl className="facts">
      <div>
        <dt>1er tour</dt>
        <dd>{fmtLongDate(premier_tour)}</dd>
      </div>
      <div>
        <dt>2nd tour</dt>
        <dd>{fmtLongDate(second_tour)}</dd>
      </div>
      {days > 0 ? (
        <div>
          <dt>Avant le 1er tour</dt>
          <dd>
            <span className="num">{days}</span> {days > 1 ? "jours" : "jour"}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

function Register() {
  return (
    <div className="sheet">
      <ul className="register">
        <li className="register-head" aria-hidden="true">
          <span>Candidat</span>
          <span>Réponses</span>
          <span>Sondages</span>
        </li>
        {activeCandidatures.map((c) => {
          const { latest } = candidatePolls(c.id);
          return (
            <li key={c.id}>
              <Link to={`/c/${c.id}`}>
                <span className="cand-name">{c.nom}</span>
                <span className="cand-party">{c.resume.parti.nom}</span>
                <span className="cand-answers">
                  <span className="num">
                    {c.resume.reponses}/{QUESTION_COUNT}
                  </span>{" "}
                  <span className="cand-unit">réponses</span>
                </span>
                <span className="cand-score">
                  <span className="visually-hidden">Moyenne des sondages : </span>
                  <span className="num">{latest ? fmtPct(latest.value) : "–"}</span>
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="sheet-note">
        Ordre alphabétique. Réponses : nombre de questions de la grille auxquelles le candidat a répondu publiquement. Sondages :
        moyenne sur {WINDOW_DAYS} jours au {fmtTimestamp(latestPollDate)}. <Link to="/methodo">Comment c’est calculé</Link>
      </p>
    </div>
  );
}

export default function Candidats() {
  return (
    <div className="page">
      <PageTitle title="Les candidats, sur une même grille">
        <p className="lead">
          {activeCandidatures.length} candidatures, {QUESTION_COUNT} questions identiques, et une source pour chaque réponse.
        </p>
        <Calendar />
      </PageTitle>
      <div className="split">
        <Register />
        <div className="split-side">
          <Section title="Dernières mises à jour">
            <Journal entries={journal.slice(0, 5)} />
            <Link to="/methodo/journal">Toutes les mises à jour</Link>
          </Section>
          {withdrawnCandidatures.length ? (
            <Section title="Candidatures retirées">
              <p className="note">Leurs fiches restent consultables telles qu’elles étaient au moment du retrait.</p>
              <ul className="link-list">
                {withdrawnCandidatures.map((c) => (
                  <li key={c.id}>
                    <Link to={`/c/${c.id}`}>{c.nom}</Link> <span className="note">{c.resume.parti.nom}</span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
