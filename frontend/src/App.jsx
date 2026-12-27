import { BookOpen, ChartLine, ListChecks, Scale, Search, Users } from "lucide-react";
import { Suspense, useEffect, useLayoutEffect, useRef } from "react";

import Candidats from "./Candidats.jsx";
import Comparer from "./Comparer.jsx";
import Fiche, { TABS } from "./Fiche.jsx";
import Methodo from "./Methodo.jsx";
import Quiz, { isQuizStep } from "./Quiz.jsx";
import Recherche from "./Recherche.jsx";
import SondagesView from "./Sondages.jsx";
import { candidature, themes } from "./content.js";
import { Link, useRoute } from "./router.jsx";
import { LoadError, Loading, PageTitle, SourceProvider } from "./ui.jsx";

const APP = "Présidentielle 2027";

const NAV = [
  ["/", "Candidats", Users],
  ["/comparer", "Comparer", Scale],
  ["/quiz", "Quiz", ListChecks],
  ["/sondages", "Sondages", ChartLine],
  ["/recherche", "Recherche", Search],
  ["/methodo", "Méthode", BookOpen],
];

/** The place of a route in the navigation: every candidate's fiche belongs to the first section. */
const sectionOf = (path) => (path === "/" || path.startsWith("/c/") ? 0 : NAV.findIndex(([to]) => to !== "/" && path.startsWith(to)));

/** « 27 » written with the cells of the grid (also in public/icon.svg). */
function Mark() {
  return (
    <svg className="mark" viewBox="0 0 34 24" aria-hidden="true">
      <path d="M0 0h4v4H0zM5 0h4v4H5zM10 0h4v4h-4zM10 5h4v4h-4zM0 10h4v4H0zM5 10h4v4H5zM10 10h4v4h-4zM0 15h4v4H0zM0 20h4v4H0zM5 20h4v4H5zM10 20h4v4h-4zM20 0h4v4h-4zM25 0h4v4h-4zM30 0h4v4h-4zM30 5h4v4h-4zM30 10h4v4h-4zM30 15h4v4h-4zM30 20h4v4h-4z" />
    </svg>
  );
}

function NotFound() {
  return (
    <section className="page">
      <PageTitle title="Page introuvable">
        <p>
          Cette adresse ne correspond à aucune page. <Link to="/">Voir les candidats</Link>
        </p>
      </PageTitle>
    </section>
  );
}

/** The page of a route, with its title for the browser tab and the history. */
function resolve({ path, query }) {
  const [, root, arg, sub] = path.split("/");
  if (!root) return { title: `${APP} : candidats, programmes et sondages`, page: <Candidats /> };
  if (root === "c") {
    const c = candidature(arg);
    if (c) {
      const [tab, label] = TABS.find(([id]) => id === sub) ?? TABS[0];
      const theme = tab === "programme" ? path.split("/")[4] : undefined;
      return { title: `${c.nom} : ${label.toLowerCase()} | ${APP}`, page: <Fiche key={c.id} candidature={c} tab={tab} themeId={theme} /> };
    }
  }
  if (root === "comparer") {
    const theme = themes.find((t) => t.id === arg) ?? themes[0];
    return { title: `Comparer : ${theme.titre} | ${APP}`, page: <Comparer theme={theme} questionId={sub} avec={query.get("avec")} /> };
  }
  if (root === "quiz" && isQuizStep(arg)) {
    const c = candidature(arg);
    return { title: `Quiz${c ? ` : ${c.nom}` : arg === "resultat" ? " : résultat" : ""} | ${APP}`, page: <Quiz step={arg} from={query.get("depuis")} /> };
  }
  if (root === "sondages") return { title: `Sondages du 1er tour | ${APP}`, page: <SondagesView /> };
  if (root === "recherche") return { title: `Recherche | ${APP}`, page: <Recherche q={query.get("q") ?? ""} /> };
  if (root === "methodo") return { title: `Méthode | ${APP}`, page: <Methodo section={arg} /> };
  return { title: `Page introuvable | ${APP}`, page: <NotFound /> };
}

export default function App() {
  const route = useRoute();
  const { title, page } = resolve(route);
  const main = useRef(null);
  const first = useRef(true);
  const at = sectionOf(route.path);
  const section = NAV[at]?.[0].slice(1) || "candidats";

  useEffect(() => {
    document.title = title;
  }, [title]);
  // Each section has its own paper (tokens.css); the browser's bar takes the same colour.
  useLayoutEffect(() => {
    document.documentElement.dataset.section = section;
    const paper = getComputedStyle(document.documentElement).backgroundColor;
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => (meta.content = paper));
  }, [section]);

  // A new screen takes the focus, so that a screen reader starts from its content and not from the link that was tapped
  // (the search screen has already given it to its field).
  useEffect(() => {
    if (!first.current && !main.current.contains(document.activeElement)) main.current.focus({ preventScroll: true });
    first.current = false;
  }, [route.screen]);

  return (
    <SourceProvider>
      <button type="button" className="skip-link" onClick={() => main.current.focus()}>
        Aller au contenu
      </button>
      <header className={page.type === Fiche ? "topbar is-fiche" : "topbar"}>
        <Link to="/" className="app-name" aria-label={`${APP}, accueil`}>
          <Mark /> {APP}
        </Link>
        <nav className="nav" aria-label="Navigation principale" style={{ "--at": at }}>
          {NAV.map(([path, label, Icon], i) => (
            <Link key={path} to={path} aria-current={i === at ? "page" : undefined}>
              <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </header>
      <main ref={main} className="main" tabIndex="-1">
        <LoadError screen={route.screen}>
          <Suspense fallback={<Loading />}>{page}</Suspense>
        </LoadError>
      </main>
    </SourceProvider>
  );
}
