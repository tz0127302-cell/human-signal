export const LOCALE_STORAGE_KEY = "human-signal-locale";

export type Locale = "en" | "zh-Hans";

export function localeFromBrowser(language: string | undefined, languages: readonly string[] = []): Locale {
  const primary = (language && language.trim()) || languages.find((entry) => entry.trim()) || "en";
  return primary.toLowerCase().startsWith("zh") ? "zh-Hans" : "en";
}

export function resolveLocale(
  saved: string | null | undefined,
  language: string | undefined,
  languages: readonly string[] = [],
): Locale {
  if (saved === "en" || saved === "zh-Hans") return saved;
  return localeFromBrowser(language, languages);
}

export function readSavedLocale(storage: Pick<Storage, "getItem">): string | null {
  try {
    return storage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeSavedLocale(storage: Pick<Storage, "setItem">, locale: Locale): void {
  storage.setItem(LOCALE_STORAGE_KEY, locale);
}
