import type { ReactNode } from "react";
import { removalCountdown } from "../lib/dates";
import type { RouteId, ThemeName } from "../types";

const LINKS: { id: RouteId; href: string; label: string }[] = [
  { id: "inspect", href: "#/inspect", label: "Inspect" },
  { id: "declare", href: "#/declare", label: "Declare" },
  { id: "policy", href: "#/policy", label: "The policy" },
];

export function Shell({
  route,
  theme,
  onTheme,
  children,
}: {
  route: RouteId;
  theme: ThemeName;
  onTheme: (theme: ThemeName) => void;
  children: ReactNode;
}) {
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <p className="spine">Human Signal · not a detector</p>
      <div className="page">
        <header className="mast">
          <div className="mast-title">
            <a className="wordmark" href="#/inspect">
              <Mark />
              <span>Human Signal</span>
            </a>
            <p className="tagline">A transparency sheet for a file you already have.</p>
          </div>
          <div className="mast-meta">
            <p>Vol. 01 · Before the removal</p>
            <p>{removalCountdown()}</p>
            <button
              type="button"
              className="text-button"
              aria-pressed={theme === "night"}
              onClick={() => onTheme(theme === "night" ? "paper" : "night")}
            >
              {theme === "night" ? "Paper" : "Night proof"}
            </button>
          </div>
          <nav className="nav" aria-label="Primary">
            {LINKS.map((link) => (
              <a key={link.id} href={link.href} aria-current={route === link.id ? "page" : undefined}>
                {link.label}
              </a>
            ))}
          </nav>
        </header>
        <main id="content" tabIndex={-1}>
          {children}
        </main>
        <footer className="colophon">
          <p>
            No audio leaves this browser. There is no account, no detector score, and no certificate of humanity.
          </p>
          <p>
            Set in Fraunces, Newsreader, and IBM Plex Mono. Measurements are ordinary signal math with the limits
            printed beside them. MIT license.
          </p>
        </footer>
      </div>
    </>
  );
}

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M9 1.2 v3.2 M9 13.6 v3.2 M1.2 9 h3.2 M13.6 9 h3.2" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="9" cy="9" r="1.7" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
