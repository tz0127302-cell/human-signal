import type { Metrics } from "./lib/heuristics";
import type { AudioTag, ContainerNote, TagFlag } from "./lib/metadata";
import type { SpectrogramData } from "./lib/spectrogram";

export interface PlaybackAudio {
  sampleRate: number;
  channels: Float32Array[];
}

export interface Inspection {
  origin: "file" | "fixture";
  fileName: string;
  mediaType: string;
  byteLength: number;
  sha256: string;
  formatId: string;
  formatLabel: string;
  durationSeconds: number | null;
  sampleRate: number | null;
  channels: number | null;
  bitDepth: number | null;
  tags: AudioTag[];
  flags: TagFlag[];
  containerNotes: ContainerNote[];
  decoded: boolean;
  decodeError: "undecodable" | null;
  metrics: Metrics | null;
  timbreCapped: boolean;
  peaks: number[];
  spectrogram: SpectrogramData | null;
  playback: PlaybackAudio | null;
}

export type RouteId = "inspect" | "declare" | "policy";
export type ThemeName = "paper" | "night";
export type InspectStatus = "idle" | "working" | "ready" | "error";
