import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { en, type Messages } from "./en";
import { readSavedLocale, resolveLocale, writeSavedLocale, type Locale } from "./locale";
import { zhHans } from "./zh-Hans";

const CATALOGS: Record<Locale, Messages> = {
  en,
  "zh-Hans": zhHans,
};

interface LocaleValue {
  locale: Locale;
  m: Messages;
  chooseLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleValue | null>(null);

function initialLocale(): Locale {
  if (typeof window === "undefined") return "en";
  const languages = navigator.languages ? Array.from(navigator.languages) : [];
  return resolveLocale(readSavedLocale(window.localStorage), navigator.language, languages);
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    const description = document.querySelector('meta[name="description"]');
    description?.setAttribute("content", CATALOGS[locale].chrome.metaDescription);
  }, [locale]);

  const value = useMemo<LocaleValue>(
    () => ({
      locale,
      m: CATALOGS[locale],
      chooseLocale: (next) => {
        try {
          writeSavedLocale(window.localStorage, next);
        } catch {
          /* The choice still applies for this visit. */
        }
        setLocale(next);
      },
    }),
    [locale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useI18n(): LocaleValue {
  const value = useContext(LocaleContext);
  if (!value) throw new Error("useI18n must be used inside LocaleProvider");
  return value;
}
