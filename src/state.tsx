import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { buildFixture } from "./lib/fixture";
import { inspectBytes } from "./lib/inspect";
import type { InspectStatus, Inspection, ThemeName } from "./types";

interface SessionValue {
  inspection: Inspection | null;
  status: InspectStatus;
  error: string | null;
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
  inspectFile: (file: File) => Promise<void>;
  inspectFixture: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [status, setStatus] = useState<InspectStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeName>(() =>
    document.documentElement.dataset.theme === "night" ? "night" : "paper",
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "night" ? "#16130f" : "#f2eadb",
    );
    try {
      localStorage.setItem("human-signal-theme", theme);
    } catch {
      /* Preference storage can be blocked. The choice still applies for this visit. */
    }
  }, [theme]);

  const value = useMemo<SessionValue>(() => {
    async function run(fileName: string, mediaType: string, bytes: Uint8Array, origin: Inspection["origin"]) {
      setStatus("working");
      setError(null);
      try {
        const next = await inspectBytes({ origin, fileName, mediaType, bytes });
        setInspection(next);
        setStatus("ready");
      } catch (caught) {
        setStatus("error");
        setError(caught instanceof Error ? caught.message : "The file could not be read.");
      }
    }

    return {
      inspection,
      status,
      error,
      theme,
      setTheme,
      inspectFile: async (file: File) => {
        const bytes = new Uint8Array(await file.arrayBuffer());
        await run(file.name, file.type || "application/octet-stream", bytes, "file");
      },
      inspectFixture: async () => {
        const fixture = buildFixture();
        await run(fixture.name, fixture.mediaType, fixture.bytes, "fixture");
      },
    };
  }, [error, inspection, status, theme]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
