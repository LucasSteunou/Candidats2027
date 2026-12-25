import { ChevronDown, ExternalLink, X } from "lucide-react";
import { Component, createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

import { firstName, fmtDate, lastName, plural } from "./format.js";

// Error reports land in RETOURS.md; the link stays hidden until an address is set.
const REPORT_EMAIL = "lulu.steun@gmail.com";

export function ReportLink({ subject }) {
  if (!REPORT_EMAIL) return null;
  const body = `Rubrique : ${subject}\nCe qui me semble inexact :\nSource proposée (si possible) :\n`;
  return (
    <p className="report">
      Une erreur, une source manquante ?{" "}
      <a href={`mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(`Erreur : ${subject}`)}&body=${encodeURIComponent(body)}`}>
        Signaler une erreur
      </a>
    </p>
  );
}

/** « Marine LE PEN »: the capitals are drawn by the stylesheet, the text keeps its usual case. */
export function Name({ nom }) {
  return (
    <>
      <span className="first-name">{firstName(nom)}</span> <span className="last-name">{lastName(nom)}</span>
    </>
  );
}

/** One cell per key question, always in the same place. Filled: answered publicly. Empty: nothing said so far. */
export function Cells({ answers }) {
  return (
    <span className="cells" aria-hidden="true">
      {[...answers].map((a, i) => (
        <i key={i} className={a === "1" ? "is-on" : undefined} />
      ))}
    </span>
  );
}

/** The coloured block at the top of a page. */
export function PageTitle({ title, children }) {
  return (
    <header className="band">
      <h1>{title}</h1>
      {children}
    </header>
  );
}

/** A titled block of a page; `aside` sits on the title's line. */
export function Section({ title, level: Heading = "h2", aside, id, children }) {
  return (
    <section className="section" id={id}>
      <div className="section-head">
        <Heading className="poster">{title}</Heading>
        {aside ? <span className="note">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** A disclosure row. `level` makes its title a real heading; `open` can also be driven by the address. */
export function Fold({ title, note, cells, open = false, level: Heading = "strong", className = "", id, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (open) ref.current.open = true;
  }, [open]);
  return (
    <details className={`fold ${className}`} ref={ref} id={id}>
      <summary>
        <Heading className="fold-title">{title}</Heading>
        {cells ? <Cells answers={cells} /> : null}
        {note ? <span className="note">{note}</span> : null}
        <ChevronDown size={20} aria-hidden="true" />
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

/** A row of links to sibling views. On a phone it scrolls sideways, and the open one is brought into view; `lead` stays put. */
export function TabBar({ label, items, lead }) {
  const row = useRef(null);
  const at = items.findIndex((i) => i.current);
  useEffect(() => {
    const current = row.current.children[at];
    if (current) row.current.scrollLeft = current.offsetLeft - (row.current.clientWidth - current.offsetWidth) / 2;
  }, [at]);
  return (
    <div className="tabs">
      {lead}
      <nav ref={row} aria-label={label}>
        {items.map((item) => (
          <a key={item.href} href={item.href} aria-current={item.current ? "page" : undefined}>
            {item.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

const WIDE = typeof window.matchMedia === "function" ? window.matchMedia("(min-width: 60rem)") : null;
const watchWide = (update) => {
  WIDE?.addEventListener("change", update);
  return () => WIDE?.removeEventListener("change", update);
};

/** True from 60rem, where a line holds about twice the characters of a phone line. */
export const useWide = () => useSyncExternalStore(watchWide, () => WIDE?.matches ?? false);

/** Cuts a paragraph at the last word before `limit` characters, never inside « ». */
export function cutText(text, limit) {
  if (text.length <= limit * 1.4) return null; // hiding less than about two lines is not worth a tap
  let head = text.slice(0, text.lastIndexOf(" ", limit));
  const quote = head.lastIndexOf("«");
  if (quote > head.lastIndexOf("»")) head = head.slice(0, quote);
  return `${head.trimEnd()}…`;
}

/** Long prose, cut with « Lire la suite » (twice as late from 60rem), its sources at the end of the last line. */
export function Prose({ text, limit = 240, sources, registry }) {
  const [open, setOpen] = useState(false);
  const cut = cutText(text, useWide() ? limit * 2 : limit);
  return (
    <p className="prose">
      {cut && !open ? cut : text}{" "}
      {cut ? (
        <button type="button" className="more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Réduire" : "Lire la suite"}
        </button>
      ) : null}{" "}
      <Refs ids={sources} registry={registry} />
    </p>
  );
}

export function Texte({ texte, registry, limit }) {
  return (
    <>
      <Prose text={texte.texte} limit={limit} sources={texte.sources} registry={registry} />
      {texte.citation ? <blockquote>{texte.citation}</blockquote> : null}
    </>
  );
}

const ORIGINE = {
  "programme-2027": "Programme 2027",
  "projet-parti": "Projet du parti",
  declaration: "Déclaration",
  "ancien-programme": "Ancien programme",
};

export function OrigineBadge({ origine, date }) {
  return (
    <span className={`badge badge-${origine}`}>
      {ORIGINE[origine]}, {fmtDate(date)}
    </span>
  );
}

export const STATUT_CANDIDATURE = {
  declare: "Candidature déclarée",
  investi: "Candidature investie par le parti",
  officiel: "Candidature officielle",
  retire: "Candidature retirée",
};

const SOURCE_TYPE = {
  officiel: "Source officielle",
  parti: "Document du parti ou du candidat",
  presse: "Presse",
  sondage: "Sondage",
  "think-tank": "Organisme d’études",
  justice: "Décision de justice",
  donnees: "Données",
};

const SourceContext = createContext(() => {});

/** A native dialog: a sheet at the foot of a phone, a centred window on a wide screen. It stays mounted so that it can slide out. */
export function Sheet({ open, title, onClose, children }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal(); // the browser traps the focus, closes on Escape and gives the focus back
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    // A click on the dialog itself is a click on its backdrop: the content fills it entirely.
    <dialog ref={ref} className="sheet" aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon-button" aria-label="Fermer" onClick={onClose}>
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Holds the single source sheet; any Refs below it can open it. */
export function SourceProvider({ children }) {
  const [sources, setSources] = useState([]);
  const [open, setOpen] = useState(false);
  const show = useCallback((list) => {
    setSources(list);
    setOpen(true);
  }, []);
  return (
    <SourceContext.Provider value={show}>
      {children}
      <Sheet open={open} title={plural(sources.length, "source")} onClose={() => setOpen(false)}>
        <SourceList sources={sources} />
      </Sheet>
    </SourceContext.Provider>
  );
}

/** Names the publishers behind a statement; a tap opens the documents themselves. */
export function Refs({ ids, registry }) {
  const openSources = useContext(SourceContext);
  if (!ids?.length) return null;
  const sources = ids.map((id) => registry[id]);
  const editeurs = [...new Set(sources.map((s) => s.editeur))];
  // Both names when they are short; otherwise the first one and how many others there are.
  const both = editeurs.join(", ");
  const label = editeurs.length < 2 || (editeurs.length === 2 && both.length <= 32) ? both : `${editeurs[0]} et ${plural(editeurs.length - 1, "autre")}`;
  return (
    <button type="button" className="refs" aria-label={`${plural(ids.length, "source")} : ${editeurs.join(", ")}`} onClick={() => openSources(sources)}>
      <span>{label}</span>
    </button>
  );
}

export function SourceList({ sources }) {
  return (
    <ul className="source-list">
      {sources.map((s) => (
        <li key={s.url}>
          <a className="source-title" href={s.url} target="_blank" rel="noreferrer">
            {s.titre} <ExternalLink size={14} aria-hidden="true" />
          </a>
          <span className="note">{[s.editeur, s.auteur, s.date ? fmtDate(s.date) : null].filter(Boolean).join(", ")}</span>
          <span className="note">
            {SOURCE_TYPE[s.type]}, consulté le {fmtDate(s.consulte)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Loading() {
  return (
    <div className="page" role="status">
      <span className="visually-hidden">Chargement…</span>
      <div className="band is-loading">
        <span className="skeleton is-title" />
        <span className="skeleton" />
        <span className="skeleton is-short" />
      </div>
    </div>
  );
}

/** A fiche that cannot be fetched (no network, or a new version published since the page was opened). */
export class LoadError extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous) {
    if (this.state.failed && previous.screen !== this.props.screen) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="page" role="alert">
        <PageTitle title="Cette page n’a pas pu être chargée">
          <p>Vérifiez la connexion, puis réessayez. Si une nouvelle version vient d’être publiée, recharger la page suffit.</p>
        </PageTitle>
        <div className="section">
          <button type="button" className="button is-main" onClick={() => window.location.reload()}>
            Recharger la page
          </button>
        </div>
      </section>
    );
  }
}
