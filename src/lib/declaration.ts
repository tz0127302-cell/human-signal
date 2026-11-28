export const SCHEMA_VERSION = "1.0.0";

export const DISCLAIMER =
  "This document is a self-attestation by the declarant. It is not a detection result, a probability, or a certificate that the recording is or is not AI-generated. A signature, if present, only shows that this exact document was signed by the holder of the matching private key. It does not prove the declarant's legal identity, and it does not prove a human performed the music.";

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

export function buildStatement(input: DeclarationInput): string {
  const declarant = input.declarant.trim() || "The declarant";
  const title = input.title.trim() || "Untitled";
  const artist = input.artist.trim() || "Unknown artist";
  if (input.aiUse === "none") {
    return `${declarant} states that, to the best of their knowledge, the recording “${title}” by ${artist} was not produced by a generative system. This is a personal statement, not a laboratory result.`;
  }
  const tools = parseTools(input.toolsText);
  const named = tools.length > 0 ? ` Tools named: ${tools.join("; ")}.` : " No tool names were given.";
  const detail = input.assistanceDetail.trim() ? ` ${input.assistanceDetail.trim()}` : "";
  return `${declarant} states that, to the best of their knowledge, the recording “${title}” by ${artist} is human-directed work. Generative tools were used only as assistance and were not the sole source of the musical output.${named}${detail}`;
}

export function buildDocument(input: DeclarationInput, source: SourceFileInfo | null): HumanSignalDocument {
  const tools = input.aiUse === "assistance" ? parseTools(input.toolsText) : [];
  return {
    humanSignal: SCHEMA_VERSION,
    kind: "self-attestation",
    disclaimer: DISCLAIMER,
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
      statement: buildStatement(input),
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

export function declarationMarkdown(document: HumanSignalDocument): string {
  const { work, declaration } = document;
  const useLine =
    declaration.aiUse === "none"
      ? "No generative system produced this recording, to the best of the declarant’s knowledge."
      : `Generative tools assisted, and were not the sole output.${
          declaration.tools.length ? ` Tools: ${declaration.tools.join(", ")}.` : ""
        }`;
  const fileLine = document.sourceFile
    ? `File \`${document.sourceFile.fileName}\` · SHA-256 \`${document.sourceFile.sha256}\`.`
    : "No audio file was attached when this statement was written.";
  const signed = document.signature
    ? `Signed ${document.signature.signedAt} with an in-browser P-256 key \`${document.signature.fingerprint}\`. The signature covers the canonical JSON, not a claim of identity.`
    : "Unsigned. A signature is optional and still would not prove authorship.";

  return [
    `## Human Signal declaration`,
    ``,
    `**${work.title || "Untitled"}** by **${work.artist || "Unknown artist"}** — self-attested on ${declaration.date || "an undated day"}.`,
    ``,
    `> ${declaration.statement}`,
    ``,
    useLine,
    ``,
    fileLine,
    ``,
    signed,
    ``,
    DISCLAIMER,
    ``,
    `[Human Signal](https://github.com/tz0127302-cell/human-signal) is a transparency sheet, not a detector.`,
    ``,
  ].join("\n");
}
