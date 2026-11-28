import type { ReactNode } from "react";
import { countdownLine } from "../i18n/display";
import { useI18n } from "../i18n/context";
import type { Locale } from "../i18n/locale";
import { daysUntilTidalRemoval } from "../lib/dates";
import type { RouteId, ThemeName } from "../types";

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
  const { m, locale, chooseLocale } = useI18n();
  const links: { id: RouteId; href: string; label: string }[] = [
    { id: "inspect", href: "#/inspect", label: m.chrome.inspect },
    { id: "declare", href: "#/declare", label: m.chrome.declare },
    { id: "policy", href: "#/policy", label: m.chrome.policy },
  ];
  return (
    <>
      <a className="skip" href="#content">
        {m.chrome.skip}
      </a>
      <p className="spine">{m.chrome.spine}</p>
      <div className="page">
        <header className="mast">
          <div className="mast-title">
            <a className="wordmark" href="#/inspect">
              <Mark />
              <span>Human Signal</span>
            </a>
            <p className="tagline">{m.chrome.tagline}</p>
          </div>
          <div className="mast-meta">
            <p>{m.chrome.volume}</p>
            <p>{countdownLine(daysUntilTidalRemoval(), m)}</p>
            <div className="mast-tools">
              <div className="lang" role="group" aria-label={m.chrome.languageLabel}>
                <LocaleButton current={locale} value="en" label={m.localeEn} onChoose={chooseLocale} />
                <LocaleButton current={locale} value="zh-Hans" label={m.localeZh} onChoose={chooseLocale} />
              </div>
              <button
                type="button"
                className="text-button"
                aria-pressed={theme === "night"}
                onClick={() => onTheme(theme === "night" ? "paper" : "night")}
              >
                {theme === "night" ? m.chrome.paper : m.chrome.night}
              </button>
            </div>
          </div>
          <nav className="nav" aria-label={m.chrome.navLabel}>
            {links.map((link) => (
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
          <p>{m.chrome.colophon1}</p>
          <p>{m.chrome.colophon2}</p>
        </footer>
      </div>
    </>
  );
}

function LocaleButton({
  current,
  value,
  label,
  onChoose,
}: {
  current: Locale;
  value: Locale;
  label: string;
  onChoose: (locale: Locale) => void;
}) {
  return (
    <button type="button" aria-pressed={current === value} onClick={() => onChoose(value)}>
      {label}
    </button>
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
