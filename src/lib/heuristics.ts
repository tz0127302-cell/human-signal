import { fftInPlace, hannWindow } from "./fft";

/** Samples quieter than this (−60 dBFS) count as silence. */
export const SILENCE_LINEAR = 10 ** (-60 / 20);
/** Samples at or above this count as clipping. */
export const CLIP_LINEAR = 0.99;
/** Spectrum, flatness, and repetition look at this much audio at most. */
export const MAX_TIMBRE_SECONDS = 120;
const FLATNESS_FRAME = 2048;
const ENVELOPE_SECONDS = 0.02;
const MIN_REPETITION_SECONDS = 1.5;
const MIN_LAG_SECONDS = 0.4;
const MAX_LAG_SECONDS = 16;
/** Below this, a lag is reported as weak instead of being named like a loop. */
const MIN_LOOP_CORRELATION = 0.45;

export interface RepetitionMeasure {
  correlation: number | null;
  lagSeconds: number | null;
  note: "ok" | "weak" | "too-short" | "flat-envelope";
}

export interface Metrics {
  sampleCount: number;
  sampleRate: number;
  channelCount: number;
  silenceRatio: number;
  clippingRatio: number;
  peakDbfs: number | null;
  rmsDbfs: number | null;
  crestDb: number | null;
  spectralFlatness: number | null;
  flatnessFrames: number;
  repetition: RepetitionMeasure;
  timbreSampleCount: number;
  timbreCapped: boolean;
}

export interface Signal {
  id: string;
  index: string;
  title: string;
  value: string;
  reading: string;
  limit: string;
}

export interface MeasureOptions {
  maxTimbreSeconds?: number;
}

function toDbfs(linear: number): number | null {
  if (!Number.isFinite(linear) || linear <= 1e-12) return null;
  return 20 * Math.log10(linear);
}

function formatDb(value: number | null): string {
  if (value === null) return "−∞ dBFS";
  const text = value.toFixed(1).replace("-", "−");
  return `${value > 0 ? "+" : ""}${text} dBFS`;
}

function formatPercent(ratio: number): string {
  if (ratio > 0 && ratio < 0.00005) return "< 0.01%";
  return `${(ratio * 100).toFixed(2)}%`;
}

/**
 * Level stats use every channel. RMS is the mono average.
 * Spectral flatness and repetition use the mono average of the first
 * `maxTimbreSeconds` (default 120) so a long file stays responsive.
 */
export function measureChannels(
  channels: Float32Array[],
  sampleRate: number,
  options: MeasureOptions = {},
): Metrics {
  const usable = channels.filter((channel) => channel.length > 0);
  const channelCount = usable.length;
  const sampleCount =
    channelCount === 0 ? 0 : usable.reduce((min, channel) => Math.min(min, channel.length), usable[0].length);
  const empty = emptyMetrics(sampleRate, channelCount);

  if (sampleCount === 0 || sampleRate <= 0) return empty;

  let silent = 0;
  let clipped = 0;
  let peak = 0;
  let sumSquares = 0;
  const mixScale = 1 / channelCount;

  for (let i = 0; i < sampleCount; i++) {
    let allQuiet = true;
    let anyClip = false;
    let mixed = 0;
    for (let c = 0; c < channelCount; c++) {
      const sample = usable[c][i];
      const abs = Math.abs(sample);
      if (abs >= SILENCE_LINEAR) allQuiet = false;
      if (abs >= CLIP_LINEAR) anyClip = true;
      if (abs > peak) peak = abs;
      mixed += sample;
    }
    if (allQuiet) silent++;
    if (anyClip) clipped++;
    const mono = mixed * mixScale;
    sumSquares += mono * mono;
  }

  const rms = Math.sqrt(sumSquares / sampleCount);
  const peakDbfs = toDbfs(peak);
  const rmsDbfs = toDbfs(rms);
  const crestDb =
    peakDbfs !== null && rmsDbfs !== null ? peakDbfs - rmsDbfs : null;

  const maxTimbreSeconds = options.maxTimbreSeconds ?? MAX_TIMBRE_SECONDS;
  const timbreCount = Math.min(sampleCount, Math.max(1, Math.floor(sampleRate * maxTimbreSeconds)));
  const timbreCapped = timbreCount < sampleCount;
  const mono = monoSlice(usable, timbreCount, mixScale);

  const flatness = spectralFlatness(mono);
  const repetition = repetitionMeasure(mono, sampleRate);

  return {
    sampleCount,
    sampleRate,
    channelCount,
    silenceRatio: silent / sampleCount,
    clippingRatio: clipped / sampleCount,
    peakDbfs,
    rmsDbfs,
    crestDb,
    spectralFlatness: flatness.mean,
    flatnessFrames: flatness.frames,
    repetition,
    timbreSampleCount: timbreCount,
    timbreCapped,
  };
}

export function measure(samples: Float32Array, sampleRate: number, options?: MeasureOptions): Metrics {
  return measureChannels([samples], sampleRate, options);
}

function emptyMetrics(sampleRate: number, channelCount: number): Metrics {
  return {
    sampleCount: 0,
    sampleRate,
    channelCount,
    silenceRatio: 0,
    clippingRatio: 0,
    peakDbfs: null,
    rmsDbfs: null,
    crestDb: null,
    spectralFlatness: null,
    flatnessFrames: 0,
    repetition: { correlation: null, lagSeconds: null, note: "too-short" },
    timbreSampleCount: 0,
    timbreCapped: false,
  };
}

function monoSlice(channels: Float32Array[], length: number, scale: number): Float32Array {
  if (channels.length === 1) return channels[0].subarray(0, length);
  const out = new Float32Array(length);
  for (let c = 0; c < channels.length; c++) {
    const channel = channels[c];
    for (let i = 0; i < length; i++) out[i] += channel[i] * scale;
  }
  return out;
}

function spectralFlatness(samples: Float32Array): { mean: number | null; frames: number } {
  if (samples.length < FLATNESS_FRAME) return { mean: null, frames: 0 };
  const window = hannWindow(FLATNESS_FRAME);
  const re = new Float64Array(FLATNESS_FRAME);
  const im = new Float64Array(FLATNESS_FRAME);
  const hop = FLATNESS_FRAME;
  let sum = 0;
  let frames = 0;

  for (let start = 0; start + FLATNESS_FRAME <= samples.length; start += hop) {
    let energy = 0;
    for (let i = 0; i < FLATNESS_FRAME; i++) {
      const sample = samples[start + i];
      energy += sample * sample;
      re[i] = sample * window[i];
      im[i] = 0;
    }
    const rms = Math.sqrt(energy / FLATNESS_FRAME);
    if (rms < SILENCE_LINEAR) continue;

    fftInPlace(re, im);
    let logSum = 0;
    let magSum = 0;
    const bins = FLATNESS_FRAME / 2 - 1;
    for (let bin = 1; bin <= bins; bin++) {
      const mag = Math.hypot(re[bin], im[bin]) + 1e-12;
      logSum += Math.log(mag);
      magSum += mag;
    }
    const geometric = Math.exp(logSum / bins);
    const arithmetic = magSum / bins;
    if (arithmetic > 0) {
      sum += geometric / arithmetic;
      frames++;
    }
  }

  if (frames === 0) return { mean: null, frames: 0 };
  return { mean: sum / frames, frames };
}

function repetitionMeasure(samples: Float32Array, sampleRate: number): RepetitionMeasure {
  const duration = samples.length / sampleRate;
  if (duration < MIN_REPETITION_SECONDS) {
    return { correlation: null, lagSeconds: null, note: "too-short" };
  }

  const frame = Math.max(1, Math.round(sampleRate * ENVELOPE_SECONDS));
  const envelope: number[] = [];
  for (let i = 0; i + frame <= samples.length; i += frame) {
    let energy = 0;
    for (let j = 0; j < frame; j++) {
      const sample = samples[i + j];
      energy += sample * sample;
    }
    envelope.push(Math.sqrt(energy / frame));
  }

  const mean = envelope.reduce((sum, value) => sum + value, 0) / envelope.length;
  let energy = 0;
  const centered = envelope.map((value) => {
    const next = value - mean;
    energy += next * next;
    return next;
  });
  const deviation = Math.sqrt(energy / centered.length);
  if (energy < 1e-10 || (mean > 0 && deviation / mean < 0.02)) {
    return { correlation: null, lagSeconds: null, note: "flat-envelope" };
  }

  const minLag = Math.max(1, Math.round(MIN_LAG_SECONDS / ENVELOPE_SECONDS));
  const maxLag = Math.min(
    centered.length - 8,
    Math.round(Math.min(MAX_LAG_SECONDS, duration / 2) / ENVELOPE_SECONDS),
  );
  if (maxLag <= minLag) {
    return { correlation: null, lagSeconds: null, note: "too-short" };
  }

  let best = 0;
  let bestLag = minLag;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let dot = 0;
    let left = 0;
    let right = 0;
    const overlap = centered.length - lag;
    for (let i = 0; i < overlap; i++) {
      const a = centered[i];
      const b = centered[i + lag];
      dot += a * b;
      left += a * a;
      right += b * b;
    }
    const denom = Math.sqrt(left * right);
    if (denom <= 1e-12) continue;
    const correlation = dot / denom;
    if (correlation > best) {
      best = correlation;
      bestLag = lag;
    }
  }

  return {
    correlation: best,
    lagSeconds: bestLag * ENVELOPE_SECONDS,
    note: best >= MIN_LOOP_CORRELATION ? "ok" : "weak",
  };
}

export interface SignalCopy {
  silenceTitle: string;
  silenceMostly: string;
  silenceSome: string;
  silenceLimit: string;
  clippingTitle: string;
  clippingNone: string;
  clippingSome: string;
  clippingLimit: string;
  peakTitle: string;
  peakReading: string;
  peakLimit: string;
  levelTitle: string;
  levelValue: string;
  levelSilent: string;
  levelNone: string;
  levelReading: string;
  levelLimit: string;
  repetitionTitle: string;
  repetitionShortValue: string;
  repetitionShortReading: string;
  repetitionShortLimit: string;
  repetitionWeakValue: string;
  repetitionWeakReading: string;
  repetitionWeakLimit: string;
  repetitionFlatValue: string;
  repetitionFlatReading: string;
  repetitionFlatLimit: string;
  repetitionStrong: string;
  repetitionSomewhat: string;
  repetitionValue: string;
  repetitionReading: string;
  repetitionLimit: string;
  flatnessTitle: string;
  flatnessEmptyValue: string;
  flatnessEmptyReading: string;
  flatnessEmptyLimit: string;
  flatnessTonal: string;
  flatnessMixed: string;
  flatnessNoisy: string;
  flatnessReading: string;
  flatnessLimit: string;
  cap: string;
  numberLocale: string;
}

export const englishSignals: SignalCopy = {
  silenceTitle: "Silence",
  silenceMostly:
    "{percent} of sample-frames sit under −60 dBFS on every channel. More of this file is quiet than not — a rest, a fade, room tone, or a file that is mostly empty.",
  silenceSome:
    "{percent} of sample-frames sit under −60 dBFS on every channel. The rest rises above that floor.",
  silenceLimit:
    "The threshold is ours (−60 dBFS), not a standard for authorship. Intentional rests, fade-outs, and field recordings all count as silence.",
  clippingTitle: "Clipping",
  clippingNone: "No decoded sample reaches within 1% of full scale.",
  clippingSome: "{percent} of sample-frames reach within 1% of full scale on at least one channel.",
  clippingLimit:
    "Loud masters, intentional distortion, and some lossy decoders all pile samples against the ceiling. This is not a generator fingerprint.",
  peakTitle: "Peak",
  peakReading: "The loudest decoded sample, on any channel, is {db}.",
  peakLimit: "Peak level is headroom in this decoded file. It says nothing about who composed the music.",
  levelTitle: "Level",
  levelValue: "{db} RMS",
  levelSilent: "−∞ dBFS",
  levelNone: "There is not enough energy to compare a peak with an average.",
  levelReading:
    "Average power of the mono mix is {rms}. The crest gap is {crest} dB: how far the true peak sits above that average.",
  levelLimit:
    "This is not ITU-R BS.1770 loudness. There is no K-weighting and no gate. Mastering and genre set these numbers. They are not an authorship test.",
  repetitionTitle: "Repetition",
  repetitionShortValue: "Too short",
  repetitionShortReading:
    "The excerpt is shorter than about a second and a half, which is too little time to look for a repeated loudness cycle.",
  repetitionShortLimit:
    "Loop-likeness here means the loudness envelope agrees with itself at some lag. It is a description of form.",
  repetitionWeakValue: "{correlation} · no strong lag",
  repetitionWeakReading:
    "The strongest agreement in the loudness envelope is {correlation}. That is too low to treat any lag as a repeated shape.",
  repetitionWeakLimit:
    "A chorus, a drum loop, or an ostinato usually clears this by a wide margin. A low number is still not evidence about who made the recording.",
  repetitionFlatValue: "Flat envelope",
  repetitionFlatReading:
    "The loudness envelope barely moves, so a loop search would only be measuring noise in the math. A held tone, a pad, or a heavily limited mix all look like this.",
  repetitionFlatLimit: "A flat envelope is not evidence of a loop, and it is not evidence against one.",
  repetitionStrong: "strongly",
  repetitionSomewhat: "somewhat",
  repetitionValue: "{correlation} · {lag} s",
  repetitionReading:
    "The loudness envelope agrees with itself most {agreement} about every {lag} seconds (correlation {correlation}).",
  repetitionLimit:
    "Choruses, drum loops, ostinatos, and bar-long production loops all do this. A high number describes form. It is not a probability that the track is AI-generated.",
  flatnessTitle: "Spectral flatness",
  flatnessEmptyValue: "—",
  flatnessEmptyReading:
    "Not enough energetic audio for a flatness reading. Frames under −60 dBFS are skipped, and each frame is 2,048 samples.",
  flatnessEmptyLimit:
    "Flatness compares a spectrum’s geometric mean with its arithmetic mean. Near 0 is tonal. Near 1 is noise-like. That is timbre, not authorship.",
  flatnessTonal: "tonal, with energy concentrated in few partials",
  flatnessMixed: "mixed, neither a pure tone nor hiss",
  flatnessNoisy: "noise-like, with energy spread across the spectrum",
  flatnessReading:
    "Average spectral flatness is {value} across {frames} energetic frames: {character}. Zero would be a single tone. One would be equal energy in every bin.",
  flatnessLimit:
    "A noisy snare and a flute sit far apart on this number. Neither position is evidence about the author.",
  cap: " Spectrum and repetition use only the first 120 seconds. Peak, silence, clipping, and level use the whole file.",
  numberLocale: "en-US",
};

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ""));
}

export function describe(metrics: Metrics, copy: SignalCopy = englishSignals): Signal[] {
  if (metrics.sampleCount === 0) return [];
  const cap = metrics.timbreCapped ? copy.cap : "";
  const silence = metrics.silenceRatio;
  const clipping = metrics.clippingRatio;
  return [
    {
      id: "silence",
      index: "01",
      title: copy.silenceTitle,
      value: formatPercent(silence),
      reading: fill(silence > 0.5 ? copy.silenceMostly : copy.silenceSome, { percent: formatPercent(silence) }),
      limit: copy.silenceLimit,
    },
    {
      id: "clipping",
      index: "02",
      title: copy.clippingTitle,
      value: formatPercent(clipping),
      reading: clipping === 0 ? copy.clippingNone : fill(copy.clippingSome, { percent: formatPercent(clipping) }),
      limit: copy.clippingLimit,
    },
    {
      id: "peak",
      index: "03",
      title: copy.peakTitle,
      value: formatDb(metrics.peakDbfs),
      reading: fill(copy.peakReading, { db: formatDb(metrics.peakDbfs) }),
      limit: copy.peakLimit,
    },
    {
      id: "level",
      index: "04",
      title: copy.levelTitle,
      value: metrics.rmsDbfs === null ? copy.levelSilent : fill(copy.levelValue, { db: formatDb(metrics.rmsDbfs) }),
      reading:
        metrics.crestDb === null
          ? copy.levelNone
          : fill(copy.levelReading, {
              rms: formatDb(metrics.rmsDbfs),
              crest: metrics.crestDb.toFixed(1).replace("-", "−"),
            }),
      limit: copy.levelLimit,
    },
    describeRepetition(metrics.repetition, copy, cap),
    describeFlatness(metrics, copy, cap),
  ];
}

function describeRepetition(repetition: RepetitionMeasure, copy: SignalCopy, cap: string): Signal {
  const base = { id: "repetition", index: "05", title: copy.repetitionTitle };
  if (repetition.note === "too-short") {
    return { ...base, value: copy.repetitionShortValue, reading: copy.repetitionShortReading, limit: copy.repetitionShortLimit + cap };
  }
  if (repetition.note === "weak") {
    const correlation = (repetition.correlation ?? 0).toFixed(2);
    return {
      ...base,
      value: fill(copy.repetitionWeakValue, { correlation }),
      reading: fill(copy.repetitionWeakReading, { correlation }),
      limit: copy.repetitionWeakLimit + cap,
    };
  }
  if (repetition.note === "flat-envelope") {
    return { ...base, value: copy.repetitionFlatValue, reading: copy.repetitionFlatReading, limit: copy.repetitionFlatLimit + cap };
  }
  const correlation = (repetition.correlation ?? 0).toFixed(2);
  const lag = (repetition.lagSeconds ?? 0).toFixed(2);
  const agreement = (repetition.correlation ?? 0) >= 0.75 ? copy.repetitionStrong : copy.repetitionSomewhat;
  return {
    ...base,
    value: fill(copy.repetitionValue, { correlation, lag }),
    reading: fill(copy.repetitionReading, { agreement, lag, correlation }),
    limit: copy.repetitionLimit + cap,
  };
}

function describeFlatness(metrics: Metrics, copy: SignalCopy, cap: string): Signal {
  const base = { id: "flatness", index: "06", title: copy.flatnessTitle };
  const value = metrics.spectralFlatness;
  if (value === null) {
    return { ...base, value: copy.flatnessEmptyValue, reading: copy.flatnessEmptyReading, limit: copy.flatnessEmptyLimit + cap };
  }
  const character = value < 0.15 ? copy.flatnessTonal : value < 0.45 ? copy.flatnessMixed : copy.flatnessNoisy;
  const shown = value < 0.001 ? "< 0.001" : value.toFixed(3);
  return {
    ...base,
    value: shown,
    reading: fill(copy.flatnessReading, {
      value: shown,
      frames: metrics.flatnessFrames.toLocaleString(copy.numberLocale),
      character,
    }),
    limit: copy.flatnessLimit + cap,
  };
}
