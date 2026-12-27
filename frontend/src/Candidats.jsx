import { QUESTION_COUNT, activeCandidatures, journal, perimetre, quiz, withdrawnCandidatures } from "./content.js";
import { fmtLongDate, fmtPct, fmtTimestamp } from "./format.js";
import { Journal } from "./Methodo.jsx";
import { WINDOW_DAYS, candidatePolls, latestPollDate } from "./polls.js";
import { Link } from "./router.jsx";
import { Cells, Name, PageTitle, Section } from "./ui.jsx";

const DAY = 86_400_000;

function Calendar() {
  const { premier_tour, second_tour } = perimetre.scrutin;
  const days = Math.ceil((Date.parse(premier_tour) - Date.now()) / DAY);
  // The year is in the name of the site.
  const short = (date) => fmtLongDate(date).replace(/ \d{4}$/, "");
  return (
    <dl className="facts">
      {days > 0 ? (
        <div>
          <dt>avant le 1er tour</dt>
          <dd className="poster">
            {days} {days > 1 ? "jours" : "jour"}
          </dd>
        </div>
      ) : null}
      <div>
        <dt>1er tour</dt>
        <dd className="poster">{short(premier_tour)}</dd>
      </div>
      <div>
        <dt>2nd tour</dt>
        <dd className="poster">{short(second_tour)}</dd>
      </div>
    </dl>
  );
}

/** The boards outside a polling station: the same surface for everyone, whatever the polls say. */
function Wall() {
  return (
    <ul className="wall">
      {activeCandidatures.map((c) => {
        const { latest } = candidatePolls(c.id);
        const [first, ...rest] = c.resume.grille;
        return (
          <li key={c.id}>
            <Link to={`/c/${c.id}`} className="panel">
              <span className="panel-name">
                <Name nom={c.nom} />
              </span>
              <span className="panel-party">{c.resume.parti.nom}</span>
              <span className="panel-grid">
                <Cells answers={first} />
                {/* Only the first theme is long: the figures stand beside the others. */}
                <span className="panel-foot">
                  <span className="panel-rows">
                    {rest.map((answers, i) => (
                      <Cells key={i} answers={answers} />
                    ))}
                  </span>
                  <span className="panel-figures">
                    <span>
                      <span className="poster">{c.resume.reponses}</span>
                      <span className="visually-hidden"> sur {QUESTION_COUNT}</span> réponses
                    </span>
                    <span>
                      <span className="poster">{latest ? fmtPct(latest.value) : "–"}</span> sondages
                    </span>
                  </span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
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
      <p className="key">
        <span>Une ligne par thème, une case par question</span>
        <span className="key-item">
          <i className="cell is-on" aria-hidden="true" /> Réponse publique
        </span>
        <span className="key-item">
          <i className="cell" aria-hidden="true" /> Rien à ce jour
        </span>
      </p>
      <Wall />
      <p className="wall-note note">
        Ordre alphabétique. Sondages : moyenne sur {WINDOW_DAYS} jours au {fmtTimestamp(latestPollDate)}.{" "}
        <Link to="/methodo">Comment c’est calculé</Link>
      </p>
      <Section title="Quel candidat est le plus proche de vous ?">
        <p>Donnez votre avis sur {quiz.length} sujets. Le quiz le compare aux positions publiques des candidats.</p>
        <Link to="/quiz" className="button is-main">
          Répondre au quiz
        </Link>
      </Section>
      <div className="split">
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
  );
}
