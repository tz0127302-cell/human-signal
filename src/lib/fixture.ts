import { concat, writeU16le, writeU32le } from "./bytes";

export const FIXTURE_NAME = "human-signal-test-tone.wav";

export interface FixtureFile {
  name: string;
  mediaType: string;
  bytes: Uint8Array;
  samples: Float32Array;
  sampleRate: number;
}

/** A three-second original sine chord. Not a song, and not evidence of anything except itself. */
export function buildFixture(): FixtureFile {
  const sampleRate = 44_100;
  const seconds = 3;
  const length = sampleRate * seconds;
  const samples = new Float32Array(length);
  const freqs = [220, 329.6276, 440];
  const fade = Math.floor(sampleRate * 0.02);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let sum = 0;
    for (const freq of freqs) sum += Math.sin(2 * Math.PI * freq * t);
    let env = 1;
    if (i < fade) env = i / fade;
    else if (i > length - fade) env = (length - i) / fade;
    samples[i] = (sum / freqs.length) * 0.72 * env;
  }

  const bytes = encodeWav(samples, sampleRate, {
    INAM: "Human Signal test tone",
    IART: "Synthetic fixture",
    ICMT: "Original three-second sine chord synthesized for demonstration. Not a song.",
  });

  return {
    name: FIXTURE_NAME,
    mediaType: "audio/wav",
    bytes,
    samples,
    sampleRate,
  };
}

export function encodeWav(
  samples: Float32Array,
  sampleRate: number,
  info: Record<string, string> = {},
): Uint8Array {
  const data = new Uint8Array(samples.length * 2);
  const view = new DataView(data.buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, Math.round(clamped * 32767), true);
  }

  const fmt = new Uint8Array(16);
  writeU16le(fmt, 0, 1);
  writeU16le(fmt, 2, 1);
  writeU32le(fmt, 4, sampleRate);
  writeU32le(fmt, 8, sampleRate * 2);
  writeU16le(fmt, 12, 2);
  writeU16le(fmt, 14, 16);

  const infoChunk = buildInfoList(info);
  const chunks = [riffChunk("fmt ", fmt), infoChunk, riffChunk("data", data)].filter(
    (chunk) => chunk.length > 0,
  );
  const body = concat(chunks);
  const header = new Uint8Array(12);
  header.set(ascii("RIFF"), 0);
  writeU32le(header, 4, 4 + body.length);
  header.set(ascii("WAVE"), 8);
  return concat([header, body]);
}

function buildInfoList(info: Record<string, string>): Uint8Array {
  const entries = Object.entries(info).filter(([, value]) => value.trim());
  if (entries.length === 0) return new Uint8Array();
  const subs = entries.map(([id, value]) => riffChunk(id, textBytes(value)));
  const payload = concat([ascii("INFO"), ...subs]);
  return riffChunk("LIST", payload);
}

function riffChunk(id: string, payload: Uint8Array): Uint8Array {
  const pad = payload.length % 2;
  const out = new Uint8Array(8 + payload.length + pad);
  out.set(ascii(id), 0);
  writeU32le(out, 4, payload.length);
  out.set(payload, 8);
  return out;
}

function textBytes(value: string): Uint8Array {
  return new TextEncoder().encode(`${value}\0`);
}

function ascii(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 0xff;
  return out;
}
