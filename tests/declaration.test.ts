import { describe, expect, it } from "vitest";
import { badgeSvg } from "../src/lib/badge";
import {
  DISCLAIMER,
  SCHEMA_VERSION,
  buildDocument,
  canonicalJson,
  declarationMarkdown,
  parseTools,
  type DeclarationInput,
} from "../src/lib/declaration";
import { createSigningKey, signDocument, verifyDocument } from "../src/lib/sign";

const input: DeclarationInput = {
  title: "Night Bus",
  artist: "Ada Marin",
  date: "2026-11-28",
  declarant: "Ada Marin",
  aiUse: "none",
  toolsText: "",
  assistanceDetail: "",
  notes: "Tracked to tape.",
};

describe("declaration document", () => {
  it("builds a stable self-attestation shape", () => {
    const document = buildDocument(input, {
      fileName: "night-bus.wav",
      byteLength: 1200,
      mediaType: "audio/wav",
      sha256: "abc123",
      durationSeconds: 180,
    });

    expect(document).toMatchObject({
      humanSignal: SCHEMA_VERSION,
      kind: "self-attestation",
      disclaimer: DISCLAIMER,
      work: { title: "Night Bus", artist: "Ada Marin" },
      declaration: {
        date: "2026-11-28",
        declarant: "Ada Marin",
        aiUse: "none",
        tools: [],
        assistanceDetail: "",
        notes: "Tracked to tape.",
      },
      sourceFile: { sha256: "abc123", fileName: "night-bus.wav" },
      signature: null,
    });
    expect(document.declaration.statement).toContain("Night Bus");
    expect(document.declaration.statement).toContain("Ada Marin");
    expect(document.declaration.statement.toLowerCase()).not.toContain("certified");
    expect(document.disclaimer.toLowerCase()).toContain("not a detection");
  });

  it("parses assistance tools and keeps them out of a none-statement", () => {
    expect(parseTools(" piano , \nSuno scratch\npiano ")).toEqual(["piano", "Suno scratch"]);
    const assisted = buildDocument(
      {
        ...input,
        aiUse: "assistance",
        toolsText: "a denoiser, a scratch drum sketch",
        assistanceDetail: "The sketch was replaced.",
      },
      null,
    );
    expect(assisted.declaration.aiUse).toBe("assistance");
    expect(assisted.declaration.tools).toEqual(["a denoiser", "a scratch drum sketch"]);
    expect(assisted.declaration.statement).toContain("not the sole source");
    expect(assisted.declaration.statement).toContain("The sketch was replaced.");
    expect(assisted.sourceFile).toBeNull();
  });

  it("writes markdown that names the work and refuses a certificate", () => {
    const markdown = declarationMarkdown(buildDocument(input, null));
    expect(markdown).toContain("Night Bus");
    expect(markdown).toContain("Ada Marin");
    expect(markdown).toContain("self-attested");
    expect(markdown.toLowerCase()).toContain("not a detector");
    expect(markdown.toLowerCase()).not.toContain("certified human");
  });

  it("sorts keys for the signed form and ignores key order", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');
  });

  it("signs the canonical document and fails if a field changes", async () => {
    const key = await createSigningKey();
    expect(key.publicKeyJwk.kty).toBe("EC");
    expect(key.privateKeyJwk.d).toBeTruthy();
    expect(key.fingerprint).toMatch(/^[0-9a-f]{16}$/);

    const signed = await signDocument(buildDocument(input, null), key, "2026-11-28T00:00:00.000Z");
    expect(signed.signature?.algorithm).toBe("ECDSA");
    expect(signed.signature?.namedCurve).toBe("P-256");
    expect(signed.signature?.hash).toBe("SHA-256");
    expect(signed.signature?.canonicalization).toBe("json-sorted-keys-v1");
    expect(signed.signature?.publicKeyJwk.d).toBeUndefined();
    expect(await verifyDocument(signed)).toBe("valid");
    expect(await verifyDocument(buildDocument(input, null))).toBe("unsigned");

    const tampered = {
      ...signed,
      work: { ...signed.work, title: "Night Bus (edit)" },
    };
    expect(await verifyDocument(tampered)).toBe("invalid");
  });

  it("draws a badge that is a statement, not a certificate", () => {
    const svg = badgeSvg(buildDocument(input, null));
    expect(svg).toContain("Night Bus");
    expect(svg).toContain("Ada Marin");
    expect(svg).toContain("Not a detection result");
    expect(svg.toLowerCase()).not.toContain("certified");
    expect(svg.toLowerCase()).not.toContain("verified human");

    const assisted = badgeSvg(
      buildDocument({ ...input, aiUse: "assistance", toolsText: "a scratch sketch" }, null),
    );
    expect(assisted).toContain("AI-ASSISTED");
    expect(assisted).toContain("Human-made");
  });
});
