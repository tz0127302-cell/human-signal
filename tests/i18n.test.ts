import { describe, expect, it } from "vitest";
import { en } from "../src/i18n/en";
import { localeFromBrowser, resolveLocale, writeSavedLocale, type Locale } from "../src/i18n/locale";
import { zhHans } from "../src/i18n/zh-Hans";
import { badgeSvg } from "../src/lib/badge";
import { buildDocument, declarationMarkdown } from "../src/lib/declaration";
import { describe as describeSignals, measure } from "../src/lib/heuristics";

function leafPaths(value: unknown, prefix: string[] = []): string[][] {
  if (typeof value === "string") return [prefix];
  if (!value || typeof value !== "object") return [];
  return Object.keys(value)
    .sort()
    .flatMap((key) => leafPaths((value as Record<string, unknown>)[key], [...prefix, key]));
}

function pathKey(path: string[]): string {
  return path.join("\u0000");
}

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe("locale catalogs", () => {
  it("gives English and Simplified Chinese the same keys", () => {
    expect(leafPaths(zhHans).map(pathKey)).toEqual(leafPaths(en).map(pathKey));
  });

  it("does not leave a long English sentence unchanged in Chinese", () => {
    const english = new Map(leafPaths(en).map((path) => [pathKey(path), read(en, path)]));
    const leftovers = leafPaths(zhHans)
      .filter((path) => {
        const value = read(zhHans, path);
        const same = value === english.get(pathKey(path));
        return same && value.length >= 24 && /[A-Za-z]{4,}/.test(value);
      })
      .map(pathKey);
    expect(leftovers).toEqual([]);
  });

  it("writes Chinese signal copy and declaration text", () => {
    const metrics = measure(Float32Array.from({ length: 4000 }, () => 0.2), 2000);
    const signals = describeSignals(metrics, zhHans.signals);
    expect(signals.map((signal) => signal.title)).toEqual(["静音", "削波", "峰值", "电平", "重复", "频谱平坦度"]);
    for (const signal of signals) {
      expect(signal.limit).toMatch(/\p{Script=Han}/u);
      expect(signal.reading).not.toMatch(/probability|certified|ai score/i);
    }

    const input = {
      title: "夜班车",
      artist: "阿达",
      date: "2026-11-28",
      declarant: "阿达",
      aiUse: "none" as const,
      toolsText: "",
      assistanceDetail: "",
      notes: "",
    };
    const document = buildDocument(input, null, zhHans.declaration);
    expect(document.disclaimer).toContain("不是检测结果");
    expect(document.declaration.statement).toContain("夜班车");
    expect(declarationMarkdown(document, zhHans.declaration)).toContain("不是探测器");
    expect(badgeSvg(document, zhHans.declaration)).toContain("不是检测结果");
    expect(badgeSvg(document, zhHans.declaration)).toContain("人工作品");
  });
});

describe("locale choice", () => {
  it("defaults from the browser language until a choice is saved", () => {
    expect(localeFromBrowser("zh")).toBe("zh-Hans");
    expect(localeFromBrowser("zh-CN")).toBe("zh-Hans");
    expect(localeFromBrowser("zh-Hans")).toBe("zh-Hans");
    expect(localeFromBrowser("zh-TW")).toBe("zh-Hans");
    expect(localeFromBrowser("en-US")).toBe("en");
    expect(localeFromBrowser("fr")).toBe("en");
    expect(localeFromBrowser(undefined, ["zh-CN", "en"])).toBe("zh-Hans");
    expect(localeFromBrowser("en", ["zh-CN"])).toBe("en");
    expect(resolveLocale(null, "zh-Hans")).toBe("zh-Hans");
    expect(resolveLocale(undefined, "en-GB", ["zh"])).toBe("en");
    expect(resolveLocale("not-a-locale", "zh")).toBe("zh-Hans");
  });

  it("persists a manual choice and keeps it ahead of the browser language", () => {
    const storage = memoryStorage();
    expect(resolveLocale(storage.getItem("human-signal-locale"), "zh-CN")).toBe("zh-Hans");
    writeSavedLocale(storage, "en");
    expect(storage.getItem("human-signal-locale")).toBe("en");
    expect(resolveLocale(storage.getItem("human-signal-locale"), "zh-CN")).toBe("en");
    writeSavedLocale(storage, "zh-Hans" satisfies Locale);
    expect(resolveLocale(storage.getItem("human-signal-locale"), "en-US")).toBe("zh-Hans");
  });
});

function read(value: unknown, path: string[]): string {
  return path.reduce<unknown>((current, key) => {
    if (!current || typeof current !== "object") return undefined;
    return (current as Record<string, unknown>)[key];
  }, value) as string;
}
