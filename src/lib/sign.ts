import { toArrayBuffer } from "./bytes";
import {
  type HumanSignalDocument,
  type SignatureBlock,
  canonicalJson,
  signableDocument,
} from "./declaration";

const ECDSA = { name: "ECDSA", namedCurve: "P-256" } as const;

export interface SigningKey {
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  fingerprint: string;
}

export async function createSigningKey(): Promise<SigningKey> {
  const pair = await crypto.subtle.generateKey(ECDSA, true, ["sign", "verify"]);
  const privateKeyJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicKeyJwk = publicOnly(await crypto.subtle.exportKey("jwk", pair.publicKey));
  const fingerprint = await fingerprintJwk(publicKeyJwk);
  return { publicKeyJwk, privateKeyJwk, fingerprint };
}

export async function signDocument(
  document: HumanSignalDocument,
  key: SigningKey,
  signedAt = new Date().toISOString(),
): Promise<HumanSignalDocument> {
  const payload = canonicalJson(signableDocument(document));
  const privateKey = await crypto.subtle.importKey("jwk", key.privateKeyJwk, ECDSA, false, ["sign"]);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(payload),
  );
  const block: SignatureBlock = {
    algorithm: "ECDSA",
    namedCurve: "P-256",
    hash: "SHA-256",
    canonicalization: "json-sorted-keys-v1",
    publicKeyJwk: key.publicKeyJwk,
    fingerprint: key.fingerprint,
    signatureBase64: bytesToBase64(new Uint8Array(signature)),
    signedAt,
  };
  return { ...document, signature: block };
}

export type VerifyResult = "unsigned" | "valid" | "invalid";

export async function verifyDocument(document: HumanSignalDocument): Promise<VerifyResult> {
  if (!document.signature) return "unsigned";
  try {
    const payload = canonicalJson(signableDocument(document));
    const key = await crypto.subtle.importKey(
      "jwk",
      publicOnly(document.signature.publicKeyJwk),
      ECDSA,
      false,
      ["verify"],
    );
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      toArrayBuffer(base64ToBytes(document.signature.signatureBase64)),
      new TextEncoder().encode(payload),
    );
    return ok ? "valid" : "invalid";
  } catch {
    return "invalid";
  }
}

export function publicOnly(jwk: JsonWebKey): JsonWebKey {
  return {
    kty: jwk.kty,
    crv: jwk.crv,
    x: jwk.x,
    y: jwk.y,
    alg: "ES256",
    ext: true,
    key_ops: ["verify"],
  };
}

export async function fingerprintJwk(jwk: JsonWebKey): Promise<string> {
  const material = canonicalJson({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(material));
  const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.slice(0, 16);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
