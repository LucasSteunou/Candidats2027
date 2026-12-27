import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** The address lives after #, so any page can be shared from a static host: #/comparer/economie?avec=le-pen,melenchon */
function parse(followed = false) {
  const [path, search] = window.location.hash.replace(/^#/, "").split("?");
  return { path: path || "/", query: new URLSearchParams(search), followed };
}

export const href = (path, query) => {
  const search = new URLSearchParams(Object.entries(query ?? {}).filter(([, v]) => v)).toString().replaceAll("%2C", ",");
  return `#${path}${search ? `?${search}` : ""}`;
};

const scrolls = new Map(); // address -> scroll position, restored by the browser's back button
let followedLink = false; // a link opens its page at the top, the back button where it was left

/** The current route. `screen` is what decides whether a new page has been opened, as opposed to a tab or a filter. */
export function useRoute() {
  const [route, setRoute] = useState(() => parse());
  const address = useRef(window.location.hash);
  const screen = route.path.split("/").slice(0, /^\/(c|quiz)\//.test(route.path) ? 3 : 2).join("/");

  useEffect(() => {
    window.history.scrollRestoration = "manual";
    const update = () => {
      scrolls.set(address.current, window.scrollY);
      address.current = window.location.hash;
      setRoute(parse(followedLink));
      followedLink = false;
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  useLayoutEffect(() => {
    window.scrollTo(0, route.followed ? 0 : (scrolls.get(window.location.hash) ?? 0));
  }, [screen]); // only when a new screen opens: a tab or a filter keeps the page where it is

  return { ...route, screen };
}

export function Link({ to, query, onClick, ...props }) {
  return (
    <a
      href={href(to, query)}
      onClick={(event) => {
        const newTab = event.metaKey || event.ctrlKey || event.shiftKey;
        followedLink = !newTab && event.currentTarget.hash !== window.location.hash;
        onClick?.(event);
      }}
      {...props}
    />
  );
}

/** Opens an address after an action that is not a link: at the top, or where the reader had left it. */
export function go(path, atTop = true) {
  document.activeElement?.blur(); // the button goes away with its screen, the focus goes to the next one
  followedLink = atTop;
  window.location.hash = href(path);
}

/** Changes a filter in the address without adding a step to the browser's history. */
export function replaceRoute(path, query) {
  window.history.replaceState(null, "", href(path, query));
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/** After `key` changes, brings `ref` back to the top of the window if it has been scrolled past. */
export function useTopOnChange(ref, key) {
  const previous = useRef(key);
  useLayoutEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    if (ref.current?.getBoundingClientRect().top < 0) ref.current.scrollIntoView({ block: "start" });
  }, [ref, key]);
}
