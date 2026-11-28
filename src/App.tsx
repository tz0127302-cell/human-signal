import { useEffect, useRef, useState } from "react";
import { Shell } from "./components/Shell";
import { DeclarePage } from "./pages/DeclarePage";
import { InspectPage } from "./pages/InspectPage";
import { PolicyPage } from "./pages/PolicyPage";
import { useI18n } from "./i18n/context";
import { useSession } from "./state";
import type { RouteId } from "./types";

function routeFromHash(hash: string): RouteId {
  const name = hash.replace(/^#\/?/, "").split(/[/?#]/)[0];
  if (name === "declare") return "declare";
  if (name === "policy") return "policy";
  return "inspect";
}

export function App() {
  const { theme, setTheme } = useSession();
  const { m, locale } = useI18n();
  const [route, setRoute] = useState<RouteId>(() => routeFromHash(window.location.hash));
  const skipFirstFocus = useRef(true);

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    document.title = m.chrome.titles[route];
    if (skipFirstFocus.current) {
      skipFirstFocus.current = false;
      return;
    }
    document.getElementById(`${route}-title`)?.focus();
  }, [route, locale, m]);

  return (
    <Shell route={route} theme={theme} onTheme={setTheme}>
      <div hidden={route !== "inspect"}>
        <InspectPage active={route === "inspect"} />
      </div>
      <div hidden={route !== "declare"}>
        <DeclarePage />
      </div>
      <div hidden={route !== "policy"}>
        <PolicyPage />
      </div>
    </Shell>
  );
}
