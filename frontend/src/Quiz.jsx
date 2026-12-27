import { ArrowLeft } from "lucide-react";
import { use, useEffect, useState } from "react";

import { Answer } from "./Fiche.jsx";
import { activeCandidatures, loadActiveFiches, quiz, quizSources, reperesSources, themes } from "./content.js";
import { fmtPct, lastName, plural } from "./format.js";
import { LABEL, MIN_ANSWERS, compare, countOpinions, leaders, positionOf, rank, readQuiz, saveQuiz } from "./quiz.js";
import { Link, go } from "./router.jsx";
import { Fold, Name, PageTitle, Refs, ReportLink, Section } from "./ui.jsx";

const RESULT = "resultat";
/** #/quiz, then a number for a statement, « resultat », or the id of a candidate for the detail. */
export const isQuizStep = (step) => !step || step === RESULT || Boolean(quiz[step - 1]) || activeCandidatures.some((c) => c.id === step);

const quizThemes = themes.filter((t) => quiz.some((q) => q.theme.id === t.id));

/** What the reader needs to know first: today's rule when the grid has it, otherwise a definition. */
function helpFor(q) {
  const repere = q.theme.reperes.find((r) => r.question === q.id);
  if (repere) return { text: `Aujourd’hui, ${repere.affichage}. ${repere.precision}`, sources: repere.sources, registry: reperesSources };
  return q.aide ? { text: q.aide, sources: q.sources, registry: quizSources } : null;
}

function Intro({ answers, onErase, erased, onRestore }) {
  const next = quiz.findIndex((q) => !answers[q.id]);
  const started = Object.keys(answers).length > 0;
  const done = next < 0;
  return (
    <div className="page">
      <PageTitle title="Quel candidat est le plus proche de vous ?">
        <p className="lead">{quiz.length} affirmations, du « pour » au « contre ». Vos réponses sont comparées aux positions publiques des candidats.</p>
        <div className="quiz-actions">
          <Link to={done ? `/quiz/${RESULT}` : `/quiz/${next + 1}`} className="button is-main">
            {done ? "Voir le résultat" : started ? `Reprendre à la question ${next + 1}` : "Commencer"}
          </Link>
          {done ? (
            <Link to="/quiz/1" className="button">
              Revoir mes réponses
            </Link>
          ) : null}
        </div>
        {erased ? (
          <p role="status">
            Réponses effacées.{" "}
            <button type="button" className="more" onClick={onRestore}>
              Annuler
            </button>
          </p>
        ) : null}
      </PageTitle>
      <div className="section">
        <ul className="quiz-notes">
          <li>
            Vos réponses restent dans ce navigateur. Rien n’est envoyé.{" "}
            {started ? (
              <button type="button" className="more" onClick={onErase}>
                Effacer mes réponses
              </button>
            ) : null}
          </li>
          <li>Un candidat est comparé seulement sur les sujets où il a pris position en public.</li>
          <li>
            Le résultat mesure une proximité sur ces {quiz.length} sujets. Ce n’est pas une consigne de vote. <Link to="/methodo/quiz">Comment c’est calculé</Link>
          </li>
        </ul>
      </div>
    </div>
  );
}

/** One cell per statement, a gap between themes: filled once an opinion is given, outlined for the one on screen. */
function Progress({ index, answers }) {
  return (
    <span className="quiz-progress" aria-hidden="true">
      {quizThemes.map((t) => (
        <span key={t.id} className="cells">
          {quiz.map((q, i) =>
            q.theme.id === t.id ? (
              <i key={q.id} className={i === index ? "is-at" : answers[q.id] && answers[q.id] !== "sans-avis" ? "is-on" : undefined} />
            ) : null,
          )}
        </span>
      ))}
    </span>
  );
}

function Statement({ index, answers, onAnswer, from }) {
  const q = quiz[index];
  const help = helpFor(q);
  const choice = (value) => (
    <button
      key={value}
      type="button"
      className={`is-${value}`}
      aria-pressed={answers[q.id] === value}
      // The second tap of a double tap would answer the next statement.
      onClick={(event) => event.detail < 2 && onAnswer(q, value)}
    >
      {LABEL[value]}
    </button>
  );
  useEffect(() => {
    loadActiveFiches(); // ready by the time the result opens
  }, []);
  return (
    <div className="page quiz-statement">
      <header className="band">
        <div className="quiz-top">
          <p>
            {q.theme.court}, {index + 1} sur {quiz.length}
          </p>
          {countOpinions(answers) >= MIN_ANSWERS ? <Link to={`/quiz/${RESULT}`}>Voir le résultat</Link> : null}
          <Progress index={index} answers={answers} />
        </div>
        <h1>{q.enonce}</h1>
        {help ? (
          <p className="quiz-help">
            {help.text} <Refs ids={help.sources} registry={help.registry} />
          </p>
        ) : null}
      </header>
      <div className="ballot" role="group" aria-label="Votre réponse">
        {["pour", "plutot-pour", "plutot-contre", "contre"].map(choice)}
        <Link to={from ? `/quiz/${from}` : index ? `/quiz/${index}` : "/quiz"} className="is-previous">
          <ArrowLeft size={18} aria-hidden="true" /> {index && !from ? "Précédente" : "Retour"}
        </Link>
        {choice("sans-avis")}
      </div>
    </div>
  );
}

function TooFew({ answers }) {
  const missing = MIN_ANSWERS - countOpinions(answers);
  const next = quiz.findIndex((q) => !answers[q.id]);
  return (
    <div className="page">
      <PageTitle title="Pas encore de résultat">
        <p className="lead">
          Il faut au moins {MIN_ANSWERS} avis, « sans avis » non compris. {missing > 0 ? `Il en manque ${missing}.` : ""}
        </p>
        <Link to={`/quiz/${next < 0 ? 1 : next + 1}`} className="button is-main">
          {Object.keys(answers).length ? "Continuer le quiz" : "Commencer le quiz"}
        </Link>
      </PageTitle>
    </div>
  );
}

const compareWith = (c, fiche, { answers, doubled }) => ({
  c,
  ...compare(quiz, answers, Object.fromEntries(quiz.map((q) => [q.id, positionOf(q, fiche.programme.themes[q.theme.id].reponses[q.id], c.id)])), doubled),
});
const tally = (result) =>
  result.compared ? `${plural(result.agreed, "accord")} sur ${plural(result.compared, "sujet comparé", "sujets comparés")}` : "Aucun sujet comparable";

const MARK = { agree: "is-on", differ: "is-off" };

/** One line per candidate, one column per statement: the same column is the same subject for everyone. */
function Results({ list }) {
  return (
    <ol className="quiz-results">
      {list.map((r) => (
        <li key={r.c.id}>
          <Link to={`/quiz/${r.c.id}`}>
            <span className="poster">
              <Name nom={r.c.nom} />
            </span>
            <span className="poster quiz-score">{r.ranked ? fmtPct(r.score) : null}</span>
            <span className="cells" aria-hidden="true">
              {r.rows.map((row) => (
                <i key={row.q.id} className={MARK[row.state]} />
              ))}
            </span>
            <span className="note">{tally(r)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

function Result({ state, onDouble, onErase }) {
  const fiches = use(loadActiveFiches());
  const results = activeCandidatures.map((c) => compareWith(c, fiches.get(c.id), state));
  const ranking = rank(results);
  if (countOpinions(state.answers) < MIN_ANSWERS || !ranking.length) return <TooFew answers={state.answers} />;
  const first = leaders(results);
  const apart = results.filter((r) => !r.ranked);
  const high = ranking[0].score;
  const low = Math.min(...first.map((r) => r.score));
  const rows = Math.max(Math.min(first.length, 4), Math.ceil(first.length / 2)); // a second column from the fifth name
  return (
    <div className="page">
      <header className={first.length > 1 ? "band quiz-first is-shared" : "band quiz-first"}>
        <h1>
          <span className="quiz-first-label">Au plus près de vos réponses</span>
          <span className="quiz-first-names" style={{ "--rows": rows }}>
            {first.map((r) => (
              <span key={r.c.id} className="quiz-first-name">
                {" "}
                <Name nom={r.c.nom} />
              </span>
            ))}
          </span>
        </h1>
        <p className="lead">
          {first.length === 1
            ? `Proximité de ${fmtPct(high)}, avec ${tally(first[0])}.`
            : low === high
              ? `Proximité de ${fmtPct(high)}, à égalité.`
              : `Proximité de ${low} à ${fmtPct(high)}, un écart trop faible pour trancher.`}
          <br />
          Ce n’est pas une consigne de vote.
        </p>
      </header>
      <Section title="Toutes les candidatures">
        <Fold title="Thèmes qui comptent double" note={state.doubled.length ? `${state.doubled.length} sur ${quizThemes.length}` : "Aucun"} className="is-quiet">
          <div className="chips">
            {quizThemes.map((t) => (
              <button key={t.id} type="button" className="chip" aria-pressed={state.doubled.includes(t.id)} onClick={() => onDouble(t.id)}>
                {t.court}
              </button>
            ))}
          </div>
        </Fold>
        <p className="key">
          <span>Une case par avis donné, dans l’ordre des questions</span>
          <span className="key-item">
            <i className="cell is-on" aria-hidden="true" /> D’accord
          </span>
          <span className="key-item">
            <i className="cell is-off" aria-hidden="true" /> Pas d’accord
          </span>
          <span className="key-item">
            <i className="cell" aria-hidden="true" /> Non comparable
          </span>
        </p>
        <Results list={ranking} />
        <p className="note">
          La proximité tient compte du nombre de sujets comparés. <Link to="/methodo/quiz">Comment c’est calculé</Link>
        </p>
      </Section>
      {apart.length ? (
        <Section title="Sans classement">
          <p>Trop peu de positions publiques sur les sujets où vous avez un avis.</p>
          <Results list={apart} />
        </Section>
      ) : null}
      <div className="section">
        <div className="quiz-actions">
          <Link to="/quiz/1" className="button">
            Revoir mes réponses
          </Link>
          <button type="button" className="button" onClick={onErase}>
            Effacer mes réponses
          </button>
        </div>
        <ReportLink subject="Quiz" />
      </div>
    </div>
  );
}

const GROUPS = [
  ["differ", "Pas d’accord avec vous"],
  ["agree", "D’accord avec vous"],
  ["silent", "Non comparable"],
];

/** Every statement against one candidate: the answer of the fiche, its origin and its sources. */
function Versus({ candidature: c, state }) {
  const fiche = use(loadActiveFiches()).get(c.id);
  if (countOpinions(state.answers) < MIN_ANSWERS) return <TooFew answers={state.answers} />;
  const result = compareWith(c, fiche, state);
  const name = lastName(c.nom).replace(/^./, (letter) => letter.toUpperCase()); // « De Villepin » opens a sentence
  return (
    <div className="page">
      <header className="band fiche-head">
        <Link to={`/quiz/${RESULT}`} className="back">
          <ArrowLeft size={20} aria-hidden="true" /> Résultat du quiz
        </Link>
        <h1>
          <Name nom={c.nom} />
        </h1>
        <p className="lead">
          {tally(result)}.{result.ranked ? ` Proximité : ${fmtPct(result.score)}.` : ""}
        </p>
        <Link to={`/c/${c.id}`} className="button">
          Voir sa fiche
        </Link>
      </header>
      {GROUPS.map(([key, title]) => {
        const rows = result.rows.filter((r) => r.state === key);
        return rows.length ? (
          <Section key={key} title={title} aside={plural(rows.length, "sujet")}>
            <div className="folds">
              {rows.map(({ q, mine, theirs }) => {
                const reponse = fiche.programme.themes[q.theme.id].reponses[q.id];
                const position = theirs ? LABEL[theirs].toLowerCase() : reponse.non_communique ? "non communiqué" : "ne tranche pas";
                return (
                  <Fold key={q.id} title={q.enonce} level="h3" note={`Vous : ${LABEL[mine].toLowerCase()}. ${name} : ${position}.`}>
                    <p className="note">{q.question.intitule}</p>
                    <Answer question={q.question} reponse={reponse} registry={fiche.sources} />
                    {theirs && q.cas?.[c.id] ? <p className="note">Passage retenu pour le quiz : {q.cas[c.id].extrait}</p> : null}
                    <p className="quiz-links">
                      <Link to={`/comparer/${q.theme.id}/${q.id}`}>Comparer tous les candidats</Link>
                      <Link to={`/quiz/${quiz.indexOf(q) + 1}`} query={{ depuis: c.id }}>
                        Changer ma réponse
                      </Link>
                    </p>
                  </Fold>
                );
              })}
            </div>
          </Section>
        ) : null;
      })}
      <div className="section">
        <ReportLink subject={`Quiz, ${c.nom}`} />
      </div>
    </div>
  );
}

/** `from`: the candidate whose detail sent the reader back to one statement, to return there once it is answered. */
export default function Quiz({ step, from }) {
  const [state, setState] = useState(() => readQuiz(quiz));
  const [erased, setErased] = useState(null); // kept until the page is closed, to undo
  const update = (next) => {
    saveQuiz(next);
    setState(next);
  };
  const origin = activeCandidatures.find((c) => c.id === from)?.id;
  const answer = (q, value) => {
    update({ ...state, answers: { ...state.answers, [q.id]: value } });
    setErased(null);
    if (origin) return go(`/quiz/${origin}`, false);
    const next = quiz.indexOf(q) + 2;
    return go(`/quiz/${next > quiz.length ? RESULT : next}`);
  };
  const erase = () => {
    setErased(state);
    update({ answers: {}, doubled: [] });
    if (step) go("/quiz");
  };
  const toggle = (id) => update({ ...state, doubled: state.doubled.includes(id) ? state.doubled.filter((d) => d !== id) : [...state.doubled, id] });

  if (step === RESULT) return <Result state={state} onDouble={toggle} onErase={erase} />;
  if (quiz[step - 1]) return <Statement key={step} index={step - 1} answers={state.answers} onAnswer={answer} from={origin} />;
  const c = activeCandidatures.find(({ id }) => id === step);
  if (c) return <Versus candidature={c} state={state} />;
  const restore = () => {
    update(erased);
    setErased(null);
  };
  return <Intro answers={state.answers} onErase={erase} erased={erased} onRestore={restore} />;
}
