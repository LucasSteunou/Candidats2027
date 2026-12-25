import { ChevronDown } from "lucide-react";
import { useState } from "react";

import TrendChart from "./TrendChart.jsx";
import { activeCandidatures, sondages } from "./content.js";
import { fmtDate, fmtPct, fmtScore, fmtTimestamp, lastName, plural } from "./format.js";
import { WINDOW_DAYS, candidatePolls, latestPollDate, scoreValue } from "./polls.js";
import { Link } from "./router.jsx";
import { Fold, PageTitle, Prose, Refs, Section } from "./ui.jsx";

// A candidate not on the ballot of a hypothesis: shown in the tables and named in the reading note.
const ABSENT = "–";
const FIRST_POLLS = 6;
const LIST = new Intl.ListFormat("fr");

const RANKED = activeCandidatures
  .map((c) => ({ c, latest: candidatePolls(c.id).latest }))
  .filter((r) => r.latest)
  .sort((a, b) => b.latest.value - a.latest.value);
const UNTESTED = activeCandidatures.filter((c) => !candidatePolls(c.id).latest);
const TESTED = activeCandidatures.filter((c) => candidatePolls(c.id).points.length);
const POLLS = [...sondages.sondages].sort((a, b) => b.terrain[1].localeCompare(a.terrain[1]));

function Averages() {
  const max = Math.ceil(Math.max(...RANKED.map((r) => scoreValue(r.latest.max))) / 10) * 10;
  const at = (score) => `${(scoreValue(score) / max) * 100}%`;
  const ticks = Array.from({ length: max / 10 + 1 }, (_, i) => i * 10);
  return (
    <div className="averages">
      <p className="note">Carré : la moyenne. Barre : du score le plus bas au plus haut publié sur la période.</p>
      <div className="ranges-axis" aria-hidden="true">
        <span className="ranges-scale">
          {ticks.map((t) => (
            <span key={t} style={{ left: at(t) }}>
              {t}
            </span>
          ))}
        </span>
      </div>
      <ol className="ranges" style={{ "--steps": max / 10 }}>
        {RANKED.map(({ c, latest }) => (
          <li key={c.id}>
            <Link to={`/c/${c.id}/popularite`}>{c.nom}</Link>
            <span className="range-value">
              <span className="poster">{fmtPct(latest.value)}</span>
              <span className="visually-hidden">
                {" "}
                en moyenne, de {fmtScore(latest.min)} à {fmtPct(latest.max)}, {plural(latest.n, "sondage")}
              </span>
            </span>
            <span className="range-track" aria-hidden="true">
              <span className="range-bar" style={{ left: at(latest.min), right: `calc(100% - ${at(latest.max)})` }} />
              <span className="range-dot" style={{ left: at(latest.value) }} />
            </span>
          </li>
        ))}
      </ol>
      <p className="note">
        Marge d’erreur d’un sondage : environ 1 à 3 points.
        {UNTESTED.length ? ` Non testés sur la période : ${UNTESTED.map((c) => c.nom).join(", ")}.` : ""}
      </p>
    </div>
  );
}

function Evolution() {
  const [id, setId] = useState(RANKED[0].c.id);
  return (
    <>
      <label className="title-select">
        <span className="visually-hidden">Candidat mis en avant</span>
        <select className="poster" value={id} onChange={(e) => setId(e.target.value)}>
          {TESTED.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>
        <ChevronDown size={22} aria-hidden="true" />
      </label>
      <TrendChart id={id} context={TESTED.map((c) => c.id)} />
    </>
  );
}

function PollTable({ poll }) {
  const ids = [...new Set(poll.hypotheses.flatMap((h) => Object.keys(h.scores)))].sort((a, b) =>
    lastName(sondages.noms[a]).localeCompare(lastName(sondages.noms[b]), "fr"),
  );
  return (
    <div className="table-scroll" tabIndex="0" role="region" aria-label={`Scores du sondage ${poll.institut}`}>
      <table>
        <thead>
          <tr>
            <th scope="col">Candidat</th>
            {poll.hypotheses.map((h, i) => (
              <th key={h.nom} scope="col">
                H{i + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ids.map((id) => (
            <tr key={id}>
              <th scope="row">{sondages.noms[id]}</th>
              {poll.hypotheses.map((h) => (
                <td key={h.nom}>{h.scores[id] === undefined ? ABSENT : fmtScore(h.scores[id])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PollLegend({ poll }) {
  // « Hypothèse 3 » or « Hypothèse unique » says nothing the column header does not already say.
  const described = poll.hypotheses.flatMap((h, i) =>
    /^Hypothèse (\d+|unique)$/.test(h.nom) ? [] : [{ n: i + 1, nom: h.nom.replace(/^Hypothèse /, "") }],
  );
  if (!described.length) return null;
  return (
    <ul className="legend">
      {described.map(({ n, nom }) => (
        <li key={n}>
          <b>H{n}</b> {nom}
        </li>
      ))}
    </ul>
  );
}

function Polls() {
  const [all, setAll] = useState(false);
  return (
    <>
      <Fold title="Comment lire les tableaux">
        <p>
          Chaque colonne (H1, H2…) est une <strong>hypothèse</strong> : un bulletin complet que l’institut soumet aux sondés. D’une
          hypothèse à l’autre, seuls quelques candidats changent, par exemple Philippe et Attal tous deux présents, ou un seul des
          deux.
        </p>
        <p>
          Chaque ligne donne le score d’un candidat, en % des suffrages exprimés ; une colonne fait environ 100 %. Un « {ABSENT} »
          signale un candidat absent de l’hypothèse : ce n’est pas un zéro. Toutes les hypothèses testées figurent ici.
        </p>
        <Prose text={sondages.note} limit={400} />
      </Fold>
      {POLLS.slice(0, all ? undefined : FIRST_POLLS).map((poll) => (
        <Fold
          key={poll.id}
          level="h3"
          title={poll.institut}
          note={`${fmtDate(poll.terrain[0]).replace(/ \d{4}$/, "")} – ${fmtDate(poll.terrain[1])}`}
        >
          <p className="note">
            Pour {LIST.format(poll.commanditaires)}. {poll.echantillon.replace(/\.?$/, ".")} <Refs ids={poll.sources} registry={sondages.sources} />
          </p>
          <PollLegend poll={poll} />
          <PollTable poll={poll} />
        </Fold>
      ))}
      {all ? null : (
        <button type="button" className="button" onClick={() => setAll(true)}>
          Voir les {POLLS.length - FIRST_POLLS} plus anciens
        </button>
      )}
    </>
  );
}

export default function SondagesView() {
  return (
    <div className="page">
      <PageTitle title="Sondages du 1er tour">
        <p className="lead">
          Chaque sondage compte une fois, quel que soit le nombre d’hypothèses testées. Un sondage mesure un moment ; ce n’est pas une
          prévision.
        </p>
      </PageTitle>
      <Section title={`Moyenne sur ${WINDOW_DAYS} jours`} aside={`au ${fmtTimestamp(latestPollDate)}`}>
        <Averages />
      </Section>
      <Section title="Évolution">
        <p className="note">
          Ligne : moyenne sur {WINDOW_DAYS} jours. Carré : un sondage, avec un trait de son score le plus bas au plus haut. En clair,
          les autres candidats.
        </p>
        <Evolution />
      </Section>
      <Section title="Tous les sondages" aside={plural(POLLS.length, "sondage")}>
        <div className="folds">
          <Polls />
        </div>
      </Section>
    </div>
  );
}
