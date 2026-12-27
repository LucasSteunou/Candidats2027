"""Content models and the objectivity checks from METHODOLOGIE.md."""

import json
import re
import datetime as dt
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator, model_validator

CONTENT_DIR = Path(__file__).resolve().parent.parent / "content"

Refs = Annotated[list[str], Field(min_length=1)]
PartialDate = Annotated[str, Field(pattern=r"^\d{4}(-\d{2}(-\d{2})?)?$")]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Source(Model):
    titre: str
    editeur: str
    auteur: str | None = None
    date: dt.date | None = None
    consulte: dt.date
    url: HttpUrl
    type: Literal["officiel", "parti", "presse", "sondage", "think-tank", "justice", "donnees"]

    @field_validator("url")
    @classmethod
    def not_wikipedia(cls, url: HttpUrl) -> HttpUrl:
        if url.host and url.host.endswith("wikipedia.org"):
            raise ValueError("Wikipédia n'est pas une source citable.")
        return url


class Texte(Model):
    texte: str
    citation: str | None = None
    sources: Refs


class Evenement(Model):
    date: PartialDate
    titre: str
    texte: str
    sources: Refs


class ChiffreCle(Model):
    libelle: str
    valeur: str
    date: PartialDate
    sources: Refs


class Avis(Model):
    type: Literal["sondage", "organisation", "presse", "personnalite"]
    auteur: str
    texte: str
    citation: str | None = None
    date: PartialDate
    sources: Refs


class Controverse(Model):
    titre: str
    date: PartialDate
    faits: str
    statut_judiciaire: Literal[
        "aucune-procedure",
        "enquete",
        "mise-en-examen",
        "renvoi-tribunal",
        "condamnation-premiere-instance",
        "appel-en-cours",
        "pourvoi-en-cassation",
        "condamnation-definitive",
        "relaxe-ou-non-lieu",
        "classement-sans-suite",
    ]
    reponse: str
    citation: str | None = None
    sources: Annotated[list[str], Field(min_length=2)]


class Chiffrage(Model):
    auteur: str
    montant: float
    unite: str
    precision: str | None = None
    sources: Refs


Origine = Literal["programme-2027", "projet-parti", "declaration", "ancien-programme"]


class Mesure(Model):
    sous_theme: str
    intitule: str
    detail: str
    origine: Origine
    date: PartialDate
    citation: str | None = None
    chiffrages: list[Chiffrage] = []
    sources: Refs


class Reponse(Model):
    valeur: float | str | None = None
    precision: str | None = None
    origine: Origine | None = None
    date: PartialDate | None = None
    sources: list[str] = []
    non_communique: dt.date | None = None

    @model_validator(mode="after")
    def answered_or_dated(self) -> "Reponse":
        if self.non_communique is not None:
            if self.valeur is not None:
                raise ValueError("Une réponse « non communiqué » n'a pas de valeur.")
        elif self.valeur is None or not self.sources or not self.origine or not self.date:
            raise ValueError("Une réponse a une valeur, une origine, une date et au moins une source, ou une date « non_communique ».")
        return self


class ThemeProgramme(Model):
    resume: Texte | None = None
    mesures: list[Mesure] = []
    reponses: dict[str, Reponse]


class Programme(Model):
    etat: Texte
    themes: dict[str, ThemeProgramme]


class Positionnement(Model):
    auto_definition: Texte
    nuance_ministere: Texte


class Parti(Model):
    nom: str
    sigle: str | None = None
    fondation: PartialDate
    positionnement: Positionnement


class Histoire(Model):
    parti: list[Evenement] = Field(min_length=1)
    candidat: list[Evenement] = Field(min_length=1)


class Popularite(Model):
    chiffres_cles: list[ChiffreCle]


class Fiche(Model):
    id: str
    nom: str
    maj: dt.date
    parti: Parti
    resume: Texte
    histoire: Histoire
    popularite: Popularite
    perception: list[Avis]
    controverses: list[Controverse]
    programme: Programme
    sources: dict[str, Source]


class Question(Model):
    id: str
    intitule: str
    type: Literal["nombre", "choix", "texte"]
    unite: str | None = None
    options: list[str] | None = None
    aide: str | None = None


class SousTheme(Model):
    id: str
    titre: str
    questions: list[Question] = Field(min_length=1)


class Repere(Model):
    """An official reference figure shown above a theme's questions; the same for every candidate."""

    id: str
    titre: str
    question: str | None = None  # the key question this figure is today's answer to
    valeur: float
    affichage: str | None = None  # when the figure does not read as a number (« 62 ans et 9 mois »)
    unite: str
    periode: str
    precision: str | None = None
    sources: Refs


class Theme(Model):
    id: str
    titre: str
    court: str  # label of the tab, on a phone
    sous_themes: list[SousTheme] = Field(min_length=1)
    reperes: list[Repere]


class Themes(Model):
    version: int
    note: str
    themes: list[Theme]
    sources: dict[str, Source]


class Candidature(Model):
    id: str
    nom: str
    etiquette_sondeurs: str | None
    statut: Literal["declare", "investi", "officiel", "retire"]  # "retire": fiche kept as an archive
    precision: str
    sources_candidature: Refs
    sources_sondage: Refs


class SansFiche(Model):
    nom: str
    raison: str
    sources: Refs


class CitesSansSondage(Model):
    noms: list[str]
    precision: str
    sources: Refs


class Scrutin(Model):
    premier_tour: dt.date
    second_tour: dt.date
    sources: Refs


class Perimetre(Model):
    maj: dt.date
    regle: str
    fenetre_sondages_jours: int
    scrutin: Scrutin
    candidatures: list[Candidature]
    testes_sans_fiche: list[SansFiche]
    cites_sans_sondage: CitesSansSondage
    sources: dict[str, Source]


Score = float | Literal["<1"]  # "<1": published as « moins de 1 % »; counts for 0.5 in totals and averages


class Hypothese(Model):
    nom: str
    scores: dict[str, Score] = Field(min_length=2)


class Sondage(Model):
    id: str
    institut: str
    commanditaires: list[str]
    terrain: Annotated[list[dt.date], Field(min_length=2, max_length=2)]
    echantillon: str
    hypotheses: list[Hypothese] = Field(min_length=1)
    sources: Refs


class Sondages(Model):
    maj: dt.date
    note: str
    noms: dict[str, str]
    sondages: list[Sondage]
    sources: dict[str, Source]


class Changement(Model):
    date: dt.date
    type: Literal["fiche", "sondages", "perimetre", "application"]
    texte: str
    candidats: list[str] = []


class Journal(Model):
    entrees: list[Changement] = Field(min_length=1)


PositionQuiz = Literal["pour", "plutot-pour", "plutot-contre", "contre"]


class CasQuiz(Model):
    """A position read by hand in a fiche. None: the passage does not settle it, so the candidate is not compared."""

    position: PositionQuiz | None
    extrait: str = Field(min_length=10)


class QuestionQuiz(Model):
    id: str  # the key question of themes.json this statement is about
    enonce: str
    aide: str | None = None
    sources: Refs | None = None
    positions: dict[str, PositionQuiz]
    cas: dict[str, CasQuiz] = {}


class Quiz(Model):
    note: str
    questions: list[QuestionQuiz] = Field(min_length=1)
    sources: dict[str, Source]


REF_KEYS = {"sources", "sources_candidature", "sources_sondage"}
# Evaluative words allowed only inside a quoted, attributed `citation` (or a party's own words / the ministry's label).
LEXIQUE = re.compile(
    r"\b(irréalistes?|démagogi(?:que|ques|e)|démagogues?|populistes?|populisme|courageu(?:x|se|ses)"
    r"|ambitieu(?:x|se|ses)|dangereu(?:x|se|ses)|scandaleu(?:x|se|ses)|utopiques?|absurdes?|laxistes?"
    r"|laxisme|brillante?s?|extrêmes?|extrémistes?|radica(?:l|le|les|ux)|sectaires?|simplistes?"
    r"|farfelue?s?|fantaisistes?|irresponsables?|audacieu(?:x|se|ses)|inquiétante?s?)\b",
    re.IGNORECASE,
)
LEXIQUE_EXEMPT = {"citation", "auto_definition", "nuance_ministere"}


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def walk(node, key=None):
    """Yield (key, value) for every value in a JSON tree."""
    if isinstance(node, dict):
        for k, v in node.items():
            yield k, v
            yield from walk(v, k)
    elif isinstance(node, list):
        for v in node:
            yield key, v
            yield from walk(v, key)


def check_references(doc: dict) -> list[str]:
    """Every cited source id exists in the document's registry, and every registered source is cited."""
    registry = set(doc.get("sources", {}))
    body = {k: v for k, v in doc.items() if k != "sources"}
    cited = {v for k, v in walk(body) if k in REF_KEYS and isinstance(v, str)}
    errors = [f"source inconnue : {ref}" for ref in sorted(cited - registry)]
    errors += [f"source jamais citée : {ref}" for ref in sorted(registry - cited)]
    return errors


def check_dates(doc: dict) -> list[str]:
    """Nothing in a dated document is more recent than its own `maj`; no source is dated after it was read."""
    maj = doc["maj"]
    errors = [
        f"source {sid} : consultée le {s['consulte']}, après la mise à jour du {maj}"
        for sid, s in doc["sources"].items()
        if s["consulte"] > maj
    ]
    errors += [
        f"source {sid} : datée du {s['date']}, après sa consultation"
        for sid, s in doc["sources"].items()
        if s.get("date") and s["date"] > s["consulte"]
    ]
    body = {k: v for k, v in doc.items() if k != "sources"}
    # Partial dates ("2026-12") compare on the length they have.
    errors += [
        f"date postérieure à la mise à jour du {maj} : {v}"
        for k, v in walk(body)
        if k in ("date", "non_communique") and isinstance(v, str) and v > maj[: len(v)]
    ]
    return errors


def check_ecriture(doc: dict) -> list[str]:
    """Slips that read badly on screen: an unclosed « », a double space, the same document registered twice."""
    body = {k: v for k, v in doc.items() if k != "sources"}
    texts = [v for _, v in walk(body) if isinstance(v, str)]
    errors = [f"guillemets « » non appariés : « {s[:80]} »" for s in texts if s.count("«") != s.count("»")]
    errors += [f"double espace : « {s[:80]} »" for s in texts if "  " in s]
    seen: dict[str, str] = {}
    for sid, source in doc["sources"].items():
        url = source["url"].rstrip("/")
        if url in seen:
            errors.append(f"même adresse pour deux sources : {seen[url]} et {sid}")
        seen[url] = sid
    return errors


def check_lexique(doc: dict) -> list[str]:
    def strings(node, key=None):
        if key in LEXIQUE_EXEMPT:
            return
        if isinstance(node, str):
            yield node
        elif isinstance(node, dict):
            for k, v in node.items():
                yield from strings(v, k)
        elif isinstance(node, list):
            for v in node:
                yield from strings(v, key)

    body = {k: v for k, v in doc.items() if k != "sources"}
    return [f"mot jugeant hors citation : « {m.group(0)} » dans « {s[:80]} »" for s in strings(body) for m in LEXIQUE.finditer(s)]


def check_fiche(doc: dict, themes: Themes) -> list[str]:
    """Charter checks that the schema alone cannot express."""
    try:
        fiche = Fiche.model_validate(doc)
    except ValueError as error:
        return [str(error)]
    errors = check_references(doc) + check_lexique(doc) + check_dates(doc) + check_ecriture(doc)

    expected = {t.id: t for t in themes.themes}
    if set(fiche.programme.themes) != set(expected):
        errors.append(f"thèmes attendus {sorted(expected)}, trouvés {sorted(fiche.programme.themes)}")
    for theme_id, prog in fiche.programme.themes.items():
        theme = expected.get(theme_id)
        if not theme:
            continue
        questions = {q.id: q for st in theme.sous_themes for q in st.questions}
        missing, extra = set(questions) - set(prog.reponses), set(prog.reponses) - set(questions)
        errors += [f"{theme_id} : question sans réponse {q}" for q in sorted(missing)]
        errors += [f"{theme_id} : question inconnue {q}" for q in sorted(extra)]
        sous_themes = {st.id for st in theme.sous_themes}
        errors += [f"{theme_id} : sous-thème inconnu {m.sous_theme}" for m in prog.mesures if m.sous_theme not in sous_themes]
        for qid, rep in prog.reponses.items():
            q = questions.get(qid)
            if not q or rep.valeur is None:
                continue
            if q.type == "nombre" and not isinstance(rep.valeur, float) and rep.valeur != "Autre":
                errors.append(f"{qid} : nombre attendu, trouvé {rep.valeur!r}")
            if q.type == "choix" and rep.valeur not in (q.options or []) + ["Autre"]:
                errors.append(f"{qid} : « {rep.valeur} » n'est pas une option")
            if rep.valeur == "Autre" and not rep.precision:
                errors.append(f"{qid} : « Autre » demande une précision")

    for c in fiche.controverses:
        if len({fiche.sources[s].editeur for s in c.sources if s in fiche.sources}) < 2:
            errors.append(f"controverse « {c.titre} » : il faut deux éditeurs différents")
    return errors


def check_sondages(doc: dict) -> list[str]:
    """Polls: known names, consistent dates, and hypotheses summing to ~100 % (catches transcription slips)."""
    try:
        data = Sondages.model_validate(doc)
    except ValueError as error:
        return [str(error)]
    errors = check_references(doc)
    ids = [s.id for s in data.sondages]
    errors += [f"sondage en double : {i}" for i in sorted({i for i in ids if ids.count(i) > 1})]
    # The /notices/files/… form answers 200 with the list of notices, not the PDF: check_links cannot see it.
    errors += [f"adresse de notice à corriger : {s.url}" for s in data.sources.values() if "/notices/files/" in str(s.url)]
    for sondage in data.sondages:
        if sondage.terrain[0] > sondage.terrain[1]:
            errors.append(f"{sondage.id} : terrain inversé")
        for hyp in sondage.hypotheses:
            errors += [f"{sondage.id} / {hyp.nom} : nom inconnu {k}" for k in hyp.scores if k not in data.noms]
            total = sum(0.5 if v == "<1" else v for v in hyp.scores.values())
            if not 97 <= total <= 103:
                errors.append(f"{sondage.id} / {hyp.nom} : total {total} % (attendu 100 ± 3)")
    return errors


def check_perimetre(doc: dict, sondages: dict, fiche_noms: dict[str, str]) -> list[str]:
    """The perimeter rule of METHODOLOGIE.md, applied to the polls actually entered."""
    try:
        perimetre = Perimetre.model_validate(doc)
        polls = Sondages.model_validate(sondages)
    except ValueError as error:
        return [str(error)]
    errors = check_references(doc)
    noms = [c.nom.split(" ", 1)[1] for c in perimetre.candidatures]
    if noms != sorted(noms, key=str.casefold):
        errors.append("ordre alphabétique par nom de famille")

    last_poll: dict[str, dt.date] = {}
    for sondage in polls.sondages:
        for person in {p for h in sondage.hypotheses for p in h.scores}:
            last_poll[person] = max(last_poll.get(person, dt.date.min), sondage.terrain[1])

    for c in perimetre.candidatures:
        if fiche_noms.get(c.id) != c.nom:
            errors.append(f"{c.id} : fiche absente ou nom différent ({fiche_noms.get(c.id)!r})")
        if c.statut in ("declare", "investi"):
            tested = last_poll.get(c.id)
            if tested is None or (perimetre.maj - tested).days > perimetre.fenetre_sondages_jours:
                errors.append(f"{c.id} : aucun sondage dans les {perimetre.fenetre_sondages_jours} jours (dernier : {tested})")

    known = {c.id for c in perimetre.candidatures}
    explained = {t.nom for t in perimetre.testes_sans_fiche}
    errors += [f"{polls.noms[p]} : testé en sondage, ni fiche ni raison donnée" for p in sorted(last_poll) if p not in known and polls.noms.get(p) not in explained]
    return errors


def check_journal(doc: dict, known: set[str]) -> list[str]:
    try:
        journal = Journal.model_validate(doc)
    except ValueError as error:
        return [str(error)]
    dates = [e.date for e in journal.entrees]
    errors = [] if dates == sorted(dates, reverse=True) else ["journal : du plus récent au plus ancien"]
    return errors + [f"journal du {e.date} : candidat inconnu {c}" for e in journal.entrees for c in e.candidats if c not in known]


def check_quiz(doc: dict, themes: Themes, fiches: dict[str, dict]) -> list[str]:
    """Every position the quiz uses still matches the fiches: a changed answer has to be read again before publishing."""
    try:
        quiz = Quiz.model_validate(doc)
    except ValueError as error:
        return [str(error)]
    errors = check_references(doc) + check_lexique(doc) + check_ecriture(doc)
    grid = {q.id: (t.id, q) for t in themes.themes for st in t.sous_themes for q in st.questions}
    ids = [q.id for q in quiz.questions]
    errors += [f"question en double : {i}" for i in sorted({i for i in ids if ids.count(i) > 1})]
    for q in quiz.questions:
        if q.id not in grid:
            errors.append(f"question inconnue : {q.id}")
            continue
        theme_id, question = grid[q.id]
        if question.type == "choix" and set(q.positions) != set(question.options or []):
            errors.append(f"{q.id} : une position par option de la grille")
        errors += [f"{q.id} : candidat inconnu {c}" for c in sorted(set(q.cas) - set(fiches))]
        for cid, fiche in fiches.items():
            rep = fiche["programme"]["themes"][theme_id]["reponses"][q.id]
            valeur = rep.get("valeur")
            valeur = f"{valeur:g}" if isinstance(valeur, int | float) else valeur
            if cid in q.cas:
                if q.cas[cid].extrait not in f"{valeur} {rep.get('precision')}":
                    errors.append(f"{q.id} / {cid} : la fiche a changé, position du quiz à relire")
            elif valeur is not None and valeur not in q.positions:
                errors.append(f"{q.id} / {cid} : réponse « {valeur[:60]} » sans position dans le quiz")
    return errors


def fiche_paths() -> list[Path]:
    return sorted((CONTENT_DIR / "candidatures").glob("*.json"))
