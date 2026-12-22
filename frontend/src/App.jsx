import { BookOpen, ChartLine, Scale, Search, Users } from "lucide-react";
import { Suspense, useEffect, useRef } from "react";

import Candidats from "./Candidats.jsx";
import Comparer from "./Comparer.jsx";
import Fiche, { TABS } from "./Fiche.jsx";
import Methodo from "./Methodo.jsx";
import Recherche from "./Recherche.jsx";
import SondagesView from "./Sondages.jsx";
import { candidature, themes } from "./content.js";
import { Link, useRoute } from "./router.jsx";
import { LoadError, Loading, PageTitle, SourceProvider } from "./ui.jsx";

const APP = "Présidentielle 2027";

const NAV = [
  ["/", "Candidats", Users],
  ["/comparer", "Comparer", Scale],
  ["/sondages", "Sondages", ChartLine],
  ["/recherche", "Recherche", Search],
  ["/methodo", "Méthode", BookOpen],
];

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

  useEffect(() => {
    document.title = title;
  }, [title]);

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
      <header className="topbar">
        <Link to="/" className="app-name" aria-label={`${APP}, accueil`}>
          Présidentielle <span>2027</span>
        </Link>
        <nav className="nav" aria-label="Navigation principale">
          {NAV.map(([path, label, Icon]) => {
            const active = path === "/" ? route.path === "/" || route.path.startsWith("/c/") : route.path.startsWith(path);
            return (
              <Link key={path} to={path} aria-current={active ? "page" : undefined}>
                <Icon size={20} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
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
