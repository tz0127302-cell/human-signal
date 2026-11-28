import { fftInPlace, hannWindow } from "./fft";

export interface SpectrogramData {
  columns: number;
  rows: number;
  /** Column-major log magnitude. Index = x * rows + bin, bin 0 is DC. */
  values: Float32Array;
  nyquist: number;
  duration: number;
}

const FFT_SIZE = 256;
const MAX_COLUMNS = 220;

export function computeSpectrogram(samples: Float32Array, sampleRate: number): SpectrogramData | null {
  if (samples.length < FFT_SIZE || sampleRate <= 0) return null;
  const rows = FFT_SIZE / 2;
  const hop = Math.max(FFT_SIZE / 2, Math.floor((samples.length - FFT_SIZE) / (MAX_COLUMNS - 1)));
  const columns = Math.max(1, Math.min(MAX_COLUMNS, Math.floor((samples.length - FFT_SIZE) / hop) + 1));
  const values = new Float32Array(columns * rows);
  const window = hannWindow(FFT_SIZE);
  const re = new Float64Array(FFT_SIZE);
  const im = new Float64Array(FFT_SIZE);

  for (let x = 0; x < columns; x++) {
    const start = x * hop;
    for (let i = 0; i < FFT_SIZE; i++) {
      re[i] = samples[start + i] * window[i];
      im[i] = 0;
    }
    fftInPlace(re, im);
    const base = x * rows;
    for (let bin = 0; bin < rows; bin++) {
      const mag = Math.hypot(re[bin], im[bin]) / FFT_SIZE;
      values[base + bin] = Math.log10(mag + 1e-8);
    }
  }

  return {
    columns,
    rows,
    values,
    nyquist: sampleRate / 2,
    duration: samples.length / sampleRate,
  };
}

export function waveformPeaks(channels: Float32Array[], buckets: number): number[] {
  if (channels.length === 0 || buckets < 1) return [];
  const length = channels.reduce((min, channel) => Math.min(min, channel.length), channels[0].length);
  if (length === 0) return [];
  const count = Math.min(buckets, length);
  const peaks = new Array<number>(count).fill(0);
  const samplesPerBucket = length / count;
  for (let bucket = 0; bucket < count; bucket++) {
    const start = Math.floor(bucket * samplesPerBucket);
    const end = Math.max(start + 1, Math.min(length, Math.floor((bucket + 1) * samplesPerBucket)));
    let peak = 0;
    for (let i = start; i < end; i++) {
      for (let c = 0; c < channels.length; c++) {
        const abs = Math.abs(channels[c][i]);
        if (abs > peak) peak = abs;
      }
    }
    peaks[bucket] = peak;
  }
  return peaks;
}

/** Mono average of the leading slice used for the picture. */
export function monoForPicture(channels: Float32Array[], maxSamples: number): Float32Array {
  if (channels.length === 0) return new Float32Array();
  const available = channels.reduce((min, channel) => Math.min(min, channel.length), channels[0].length);
  const length = Math.min(available, maxSamples);
  if (channels.length === 1) return channels[0].subarray(0, length);
  const scale = 1 / channels.length;
  const out = new Float32Array(length);
  for (let c = 0; c < channels.length; c++) {
    const channel = channels[c];
    for (let i = 0; i < length; i++) out[i] += channel[i] * scale;
  }
  return out;
}
