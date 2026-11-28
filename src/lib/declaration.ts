import { fill } from "./heuristics";

export const SCHEMA_VERSION = "1.0.0";

export interface DeclarationCopy {
  disclaimer: string;
  fallbackDeclarant: string;
  untitled: string;
  unknownArtist: string;
  statementNone: string;
  statementAssist: string;
  toolsNamed: string;
  toolsMissing: string;
  mdHeading: string;
  mdByline: string;
  undated: string;
  useNone: string;
  useAssist: string;
  toolsInline: string;
  fileAttached: string;
  fileMissing: string;
  signed: string;
  unsigned: string;
  mdFooter: string;
  badgeAria: string;
  badgeBrand: string;
  badgeStamp: string;
  badgeHuman: string;
  badgeAssist: string;
  badgeNone: string;
  badgeUnnamed: string;
  badgeUndated: string;
  badgeLimit: string;
  badgeFont: string;
  badgeMono: string;
  badgeBrandTracking: string;
  badgeStampTracking: string;
  badgeLineTracking: string;
}

export const englishDeclaration: DeclarationCopy = {
  disclaimer:
    "This document is a self-attestation by the declarant. It is not a detection result, a probability, or a certificate that the recording is or is not AI-generated. A signature, if present, only shows that this exact document was signed by the holder of the matching private key. It does not prove the declarant's legal identity, and it does not prove a human performed the music.",
  fallbackDeclarant: "The declarant",
  untitled: "Untitled",
  unknownArtist: "Unknown artist",
  statementNone:
    "{declarant} states that, to the best of their knowledge, the recording “{title}” by {artist} was not produced by a generative system. This is a personal statement, not a laboratory result.",
  statementAssist:
    "{declarant} states that, to the best of their knowledge, the recording “{title}” by {artist} is human-directed work. Generative tools were used only as assistance and were not the sole source of the musical output.",
  toolsNamed: " Tools named: {tools}.",
  toolsMissing: " No tool names were given.",
  mdHeading: "## Human Signal declaration",
  mdByline: "**{title}** by **{artist}** — self-attested on {date}.",
  undated: "an undated day",
  useNone: "No generative system produced this recording, to the best of the declarant’s knowledge.",
  useAssist: "Generative tools assisted, and were not the sole output.",
  toolsInline: " Tools: {tools}.",
  fileAttached: "File `{name}` · SHA-256 `{hash}`.",
  fileMissing: "No audio file was attached when this statement was written.",
  signed:
    "Signed {when} with an in-browser P-256 key `{fingerprint}`. The signature covers the canonical JSON, not a claim of identity.",
  unsigned: "Unsigned. A signature is optional and still would not prove authorship.",
  mdFooter: "[Human Signal](https://github.com/tz0127302-cell/human-signal) is a transparency sheet, not a detector.",
  badgeAria: "Human Signal self-attestation badge",
  badgeBrand: "HUMAN SIGNAL",
  badgeStamp: "SELF-ATTESTED",
  badgeHuman: "Human-made",
  badgeAssist: "AI-ASSISTED, NOT THE SOLE OUTPUT",
  badgeNone: "NO GENERATIVE SYSTEM CLAIMED",
  badgeUnnamed: "Unnamed declarant",
  badgeUndated: "Undated",
  badgeLimit: "Not a detection result. Not a certificate.",
  badgeFont: "Georgia, 'Iowan Old Style', Palatino, 'Palatino Linotype', serif",
  badgeMono: "ui-monospace, 'IBM Plex Mono', monospace",
  badgeBrandTracking: "2",
  badgeStampTracking: "1.5",
  badgeLineTracking: "1.2",
};

export const DISCLAIMER = englishDeclaration.disclaimer;

export type AiUse = "none" | "assistance";

export interface DeclarationInput {
  title: string;
  artist: string;
  date: string;
  declarant: string;
  aiUse: AiUse;
  toolsText: string;
  assistanceDetail: string;
  notes: string;
}

export interface SourceFileInfo {
  fileName: string;
  byteLength: number;
  mediaType: string;
  sha256: string;
  durationSeconds: number | null;
}

export interface SignatureBlock {
  algorithm: "ECDSA";
  namedCurve: "P-256";
  hash: "SHA-256";
  canonicalization: "json-sorted-keys-v1";
  publicKeyJwk: JsonWebKey;
  fingerprint: string;
  signatureBase64: string;
  signedAt: string;
}

export interface HumanSignalDocument {
  humanSignal: typeof SCHEMA_VERSION;
  kind: "self-attestation";
  disclaimer: string;
  work: {
    title: string;
    artist: string;
  };
  declaration: {
    date: string;
    declarant: string;
    aiUse: AiUse;
    tools: string[];
    assistanceDetail: string;
    notes: string;
    statement: string;
  };
  sourceFile: SourceFileInfo | null;
  signature: SignatureBlock | null;
}

export function parseTools(toolsText: string): string[] {
  const seen = new Set<string>();
  const tools: string[] = [];
  for (const part of toolsText.split(/[\n,]/)) {
    const tool = part.trim();
    if (!tool) continue;
    const key = tool.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tools.push(tool);
  }
  return tools;
}

export function buildStatement(input: DeclarationInput, copy: DeclarationCopy = englishDeclaration): string {
  const declarant = input.declarant.trim() || copy.fallbackDeclarant;
  const title = input.title.trim() || copy.untitled;
  const artist = input.artist.trim() || copy.unknownArtist;
  const names = { declarant, title, artist };
  if (input.aiUse === "none") return fill(copy.statementNone, names);
  const tools = parseTools(input.toolsText);
  const named = tools.length > 0 ? fill(copy.toolsNamed, { tools: tools.join("; ") }) : copy.toolsMissing;
  const detail = input.assistanceDetail.trim() ? ` ${input.assistanceDetail.trim()}` : "";
  return `${fill(copy.statementAssist, names)}${named}${detail}`;
}

export function buildDocument(
  input: DeclarationInput,
  source: SourceFileInfo | null,
  copy: DeclarationCopy = englishDeclaration,
): HumanSignalDocument {
  const tools = input.aiUse === "assistance" ? parseTools(input.toolsText) : [];
  return {
    humanSignal: SCHEMA_VERSION,
    kind: "self-attestation",
    disclaimer: copy.disclaimer,
    work: {
      title: input.title.trim(),
      artist: input.artist.trim(),
    },
    declaration: {
      date: input.date.trim(),
      declarant: input.declarant.trim(),
      aiUse: input.aiUse,
      tools,
      assistanceDetail: input.aiUse === "assistance" ? input.assistanceDetail.trim() : "",
      notes: input.notes.trim(),
      statement: buildStatement(input, copy),
    },
    sourceFile: source,
    signature: null,
  };
}

export function documentToJson(document: HumanSignalDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) {
      if (source[key] === undefined) continue;
      sorted[key] = sortKeys(source[key]);
    }
    return sorted;
  }
  return value;
}

export function signableDocument(document: HumanSignalDocument): HumanSignalDocument {
  return { ...document, signature: null };
}

export function declarationMarkdown(
  document: HumanSignalDocument,
  copy: DeclarationCopy = englishDeclaration,
): string {
  const { work, declaration } = document;
  const useLine =
    declaration.aiUse === "none"
      ? copy.useNone
      : `${copy.useAssist}${declaration.tools.length ? fill(copy.toolsInline, { tools: declaration.tools.join(", ") }) : ""}`;
  const fileLine = document.sourceFile
    ? fill(copy.fileAttached, { name: document.sourceFile.fileName, hash: document.sourceFile.sha256 })
    : copy.fileMissing;
  const signed = document.signature
    ? fill(copy.signed, { when: document.signature.signedAt, fingerprint: document.signature.fingerprint })
    : copy.unsigned;

  return [
    copy.mdHeading,
    ``,
    fill(copy.mdByline, {
      title: work.title || copy.untitled,
      artist: work.artist || copy.unknownArtist,
      date: declaration.date || copy.undated,
    }),
    ``,
    `> ${declaration.statement}`,
    ``,
    useLine,
    ``,
    fileLine,
    ``,
    signed,
    ``,
    copy.disclaimer,
    ``,
    copy.mdFooter,
    ``,
  ].join("\n");
}
