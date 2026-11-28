import { toArrayBuffer } from "./bytes";
import { MAX_TIMBRE_SECONDS, describe, measureChannels } from "./heuristics";
import { readContainer } from "./metadata";
import { computeSpectrogram, monoForPicture, waveformPeaks } from "./spectrogram";
import type { Inspection } from "../types";

export interface InspectRequest {
  origin: "file" | "fixture";
  fileName: string;
  mediaType: string;
  bytes: Uint8Array;
}

export async function inspectBytes(request: InspectRequest): Promise<Inspection> {
  const container = readContainer(request.bytes, request.fileName, request.mediaType);
  const sha256 = await sha256Hex(request.bytes);
  const decoded = await tryDecode(request.bytes);

  const base: Inspection = {
    origin: request.origin,
    fileName: request.fileName,
    mediaType: request.mediaType || "application/octet-stream",
    byteLength: request.bytes.byteLength,
    sha256,
    formatId: container.formatId,
    formatLabel: container.formatLabel,
    durationSeconds: null,
    sampleRate: container.sampleRate,
    channels: container.channels,
    bitDepth: container.bitDepth,
    tags: container.tags,
    flags: container.flags,
    containerNotes: container.notes,
    decoded: false,
    decodeError: null,
    signals: [],
    timbreCapped: false,
    peaks: [],
    spectrogram: null,
    playback: null,
  };

  if (!decoded) {
    return {
      ...base,
      decodeError:
        "This browser could not decode the audio samples. Tags are shown when the container could be read. Try WAV or MP3 if a compressed file stays silent.",
    };
  }

  const metrics = measureChannels(decoded.channels, decoded.sampleRate);
  const pictureLength = Math.min(
    decoded.channels[0]?.length ?? 0,
    Math.floor(decoded.sampleRate * MAX_TIMBRE_SECONDS),
  );
  const mono = monoForPicture(decoded.channels, pictureLength);
  return {
    ...base,
    decoded: true,
    durationSeconds: decoded.channels[0].length / decoded.sampleRate,
    sampleRate: decoded.sampleRate,
    channels: decoded.channels.length,
    signals: describe(metrics),
    timbreCapped: metrics.timbreCapped,
    peaks: waveformPeaks(decoded.channels, 960),
    spectrogram: computeSpectrogram(mono, decoded.sampleRate),
    playback: decoded,
  };
}

async function tryDecode(
  bytes: Uint8Array,
): Promise<{ sampleRate: number; channels: Float32Array[] } | null> {
  if (typeof AudioContext === "undefined") return null;
  const copy = bytes.slice().buffer;
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(copy);
    const channels: Float32Array[] = [];
    for (let i = 0; i < audio.numberOfChannels; i++) {
      channels.push(new Float32Array(audio.getChannelData(i)));
    }
    if (channels.length === 0 || channels[0].length === 0) return null;
    return { sampleRate: audio.sampleRate, channels };
  } catch {
    return null;
  } finally {
    await context.close();
  }
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", toArrayBuffer(bytes));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
