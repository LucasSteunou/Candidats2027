import { useEffect } from "react";

import methodologie from "../../METHODOLOGIE.md?raw";
import { QUESTION_COUNT, activeCandidatures, candidature, journal, perimetre } from "./content.js";
import { fmtDate, fmtLongDate, fmtNumber, plain, plural, typo } from "./format.js";
import { Link } from "./router.jsx";
import { Fold, PageTitle, Refs, ReportLink, STATUT_CANDIDATURE, Section } from "./ui.jsx";

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

function inline(text) {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i}>{typo(part.slice(2, -2))}</strong>;
    if (part.startsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      return (
        <a key={i} href={link[2]} target="_blank" rel="noreferrer">
          {typo(link[1])}
        </a>
      );
    }
    return typo(part);
  });
}

/** Renders the small Markdown subset METHODOLOGIE.md uses: paragraphs, flat lists, bold, code, links. */
function Markdown({ source }) {
  const blocks = [];
  let list = null;
  for (const line of source.split("\n")) {
    const item = line.match(/^(\d+\.|-) (.*)/);
    if (item) {
      list ??= { ordered: item[1] !== "-", items: [] };
      list.items.push(item[2]);
      continue;
    }
    if (list) blocks.push(list);
    list = null;
    if (line.trim() && !line.startsWith("# ")) blocks.push({ text: line });
  }
  if (list) blocks.push(list);

  return blocks.map((b, i) => {
    if (b.text) return <p key={i}>{inline(b.text)}</p>;
    const List = b.ordered ? "ol" : "ul";
    return (
      <List key={i}>
        {b.items.map((item, j) => (
          <li key={j}>{inline(item)}</li>
        ))}
      </List>
    );
  });
}

/** The text of a journal entry, the names of the candidates it concerns linked to their fiche. */
function withLinks(texte, ids = []) {
  const names = ids.map((id) => candidature(id).nom);
  if (!names.length) return texte;
  return texte.split(new RegExp(`(${names.join("|")})`)).map((part, i) => {
    const at = names.indexOf(part);
    return at < 0 ? part : <Link key={i} to={`/c/${ids[at]}`}>{part}</Link>;
  });
}

/** Entries of content/journal.json, newest first. */
export function Journal({ entries }) {
  return (
    <ol className="journal">
      {entries.map((e) => (
        <li key={`${e.date}-${e.texte}`}>
          <time dateTime={e.date}>{fmtDate(e.date)}</time>
          <p>{withLinks(e.texte, e.candidats)}</p>
        </li>
      ))}
    </ol>
  );
}

const BALANCE = [
  ["reponses", `Réponses sur ${QUESTION_COUNT}`],
  ["mesures", "Mesures"],
  ["controverses", "Controverses"],
  ["sources", "Sources"],
  ["mots", "Mots"],
];

/** The size of each fiche, side by side: a fiche treated at greater length than the others shows here. */
function Balance() {
  return (
    <>
      <p>
        Ces chiffres sont calculés à partir des fiches elles-mêmes. Un écart peut venir du candidat (programme publié ou non, longueur du
        parcours) ou de notre travail : ce tableau sert à le voir et à le corriger.
      </p>
      <div className="table-scroll" tabIndex="0" role="region" aria-label="Taille des fiches">
        <table>
          <thead>
            <tr>
              <th scope="col">Candidat</th>
              {BALANCE.map(([key, label]) => (
                <th key={key} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {activeCandidatures.map((c) => (
              <tr key={c.id}>
                <th scope="row">{c.nom}</th>
                {BALANCE.map(([key]) => (
                  <td key={key}>{fmtNumber(c.resume[key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Perimetre() {
  const registry = perimetre.sources;
  const withdrawn = perimetre.candidatures.length - activeCandidatures.length;
  return (
    <>
      <p>
        1er tour le {fmtLongDate(perimetre.scrutin.premier_tour)}, 2nd tour le {fmtLongDate(perimetre.scrutin.second_tour)}.{" "}
        <Refs ids={perimetre.scrutin.sources} registry={registry} />
      </p>
      <div className="folds">
        <Fold title="Candidatures retenues" level="h3" note={`${activeCandidatures.length} en lice, ${plural(withdrawn, "retirée")}`}>
          <dl className="answers">
            {perimetre.candidatures.map((c) => (
              <div key={c.id}>
                <dt>{c.nom}</dt>
                <dd>
                  {STATUT_CANDIDATURE[c.statut]}. {c.precision}{" "}
                  <Refs ids={[...c.sources_candidature, ...c.sources_sondage]} registry={registry} />
                </dd>
              </div>
            ))}
          </dl>
        </Fold>
        <Fold title="Testés en sondage, sans fiche" level="h3" note={plural(perimetre.testes_sans_fiche.length, "personne")}>
          <dl className="answers">
            {perimetre.testes_sans_fiche.map((t) => (
              <div key={t.nom}>
                <dt>{t.nom}</dt>
                <dd>
                  {t.raison} <Refs ids={t.sources} registry={registry} />
                </dd>
              </div>
            ))}
          </dl>
        </Fold>
        <Fold title="Cités sans sondage" level="h3" note={plural(perimetre.cites_sans_sondage.noms.length, "personne")}>
          <p>
            {perimetre.cites_sans_sondage.noms.join(", ")}. {perimetre.cites_sans_sondage.precision}{" "}
            <Refs ids={perimetre.cites_sans_sondage.sources} registry={registry} />
          </p>
        </Fold>
      </div>
    </>
  );
}

const RECENT = 6;

export default function Methodo({ section }) {
  const [intro, ...sections] = methodologie.split(/^(?=## )/m);
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView({ block: "start" });
  }, [section]);
  return (
    <div className="page">
      <PageTitle title="Comment l’application est faite">
        <div className="prose">
          <Markdown source={intro} />
        </div>
      </PageTitle>
      <Section title="Les règles">
        <div className="folds">
          {/* One fold per ## section of METHODOLOGIE.md, its heading as the fold's title. */}
          {sections.map((text) => {
            const [heading, ...body] = text.split("\n");
            const id = plain(heading.slice(3)).replaceAll(" ", "-"); // so that #/methodo/quiz opens its rule
            return (
              <Fold key={heading} title={typo(heading.slice(3))} level="h3" id={id} open={section === id}>
                <div className="prose">
                  <Markdown source={body.join("\n")} />
                </div>
              </Fold>
            );
          })}
        </div>
      </Section>
      <Section title="Équilibre entre les fiches" id="equilibre">
        <Balance />
      </Section>
      <Section title="Qui figure dans l’application" aside={`au ${fmtDate(perimetre.maj)}`} id="perimetre">
        <Perimetre />
      </Section>
      <Section title="Journal des mises à jour" id="journal">
        <Journal entries={journal.slice(0, RECENT)} />
        {journal.length > RECENT ? (
          <Fold title="Mises à jour plus anciennes" note={plural(journal.length - RECENT, "entrée")} open={section === "journal"}>
            <Journal entries={journal.slice(RECENT)} />
          </Fold>
        ) : null}
      </Section>
      <div className="section">
        <ReportLink subject="Méthode" />
      </div>
    </div>
  );
}
