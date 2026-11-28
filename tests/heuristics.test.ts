import { describe, expect, it } from "vitest";
import { describe as describeSignals, measure } from "../src/lib/heuristics";

function tone(seconds: number, sampleRate: number, freq: number, amplitude = 0.5): Float32Array {
  const samples = new Float32Array(Math.floor(seconds * sampleRate));
  for (let i = 0; i < samples.length; i++) {
    samples[i] = amplitude * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  }
  return samples;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("heuristic math", () => {
  it("treats digital silence as silent, with no peak", () => {
    const short = measure(new Float32Array(2000), 8000);
    expect(short.silenceRatio).toBe(1);
    expect(short.clippingRatio).toBe(0);
    expect(short.peakDbfs).toBeNull();
    expect(short.rmsDbfs).toBeNull();
    expect(short.repetition.note).toBe("too-short");

    const held = measure(new Float32Array(16000), 8000);
    expect(held.repetition.note).toBe("flat-envelope");
  });

  it("measures a constant level without clipping", () => {
    const samples = new Float32Array(1000);
    samples.fill(0.5);
    const metrics = measure(samples, 8000);
    expect(metrics.peakDbfs).toBeCloseTo(20 * Math.log10(0.5), 5);
    expect(metrics.rmsDbfs).toBeCloseTo(20 * Math.log10(0.5), 5);
    expect(metrics.crestDb).toBeCloseTo(0, 5);
    expect(metrics.clippingRatio).toBe(0);
    expect(metrics.silenceRatio).toBe(0);
  });

  it("counts full-scale samples as clipping", () => {
    const metrics = measure(Float32Array.of(0, 1, -1, 0.2), 1000);
    expect(metrics.clippingRatio).toBe(0.5);
    expect(metrics.peakDbfs).toBeCloseTo(0, 5);
  });

  it("hears a pure tone as more tonal than noise", () => {
    const sampleRate = 8000;
    const sine = tone(2, sampleRate, 440, 0.6);
    const random = mulberry32(7);
    const noise = new Float32Array(sampleRate);
    for (let i = 0; i < noise.length; i++) noise[i] = (random() * 2 - 1) * 0.6;

    const tonal = measure(sine, sampleRate);
    const noisy = measure(noise, sampleRate);
    expect(tonal.spectralFlatness).not.toBeNull();
    expect(noisy.spectralFlatness).not.toBeNull();
    expect(tonal.spectralFlatness!).toBeLessThan(0.25);
    expect(noisy.spectralFlatness!).toBeGreaterThan(tonal.spectralFlatness! + 0.15);
    expect(tonal.clippingRatio).toBe(0);
    expect(tonal.repetition.note).toBe("flat-envelope");
  });

  it("finds a repeated loudness pulse near its period", () => {
    const sampleRate = 4000;
    const period = sampleRate;
    const samples = new Float32Array(sampleRate * 4);
    for (let i = 0; i < samples.length; i++) {
      const within = i % period;
      const gate = within < sampleRate * 0.15 ? 1 : 0;
      samples[i] = gate * Math.sin((2 * Math.PI * 220 * i) / sampleRate) * 0.8;
    }
    const metrics = measure(samples, sampleRate);
    expect(metrics.repetition.note).toBe("ok");
    expect(metrics.repetition.correlation).toBeGreaterThan(0.8);
    expect(metrics.repetition.lagSeconds).toBeGreaterThan(0.9);
    expect(metrics.repetition.lagSeconds).toBeLessThan(1.15);
    expect(metrics.silenceRatio).toBeGreaterThan(0.5);
  });

  it("caps timbre analysis and still levels the whole file", () => {
    const samples = new Float32Array(3000);
    samples.fill(0.2);
    const metrics = measure(samples, 1000, { maxTimbreSeconds: 1 });
    expect(metrics.sampleCount).toBe(3000);
    expect(metrics.timbreSampleCount).toBe(1000);
    expect(metrics.timbreCapped).toBe(true);
    expect(metrics.peakDbfs).toBeCloseTo(20 * Math.log10(0.2), 4);
  });

  it("returns no signals for an empty buffer", () => {
    expect(describeSignals(measure(new Float32Array(), 44100))).toEqual([]);
  });

  it("prints a limit under every signal and does not score authorship", () => {
    const metrics = measure(tone(2, 8000, 330, 0.4), 8000);
    const signals = describeSignals(metrics);
    expect(signals.map((signal) => signal.id)).toEqual([
      "silence",
      "clipping",
      "peak",
      "level",
      "repetition",
      "flatness",
    ]);
    for (const signal of signals) {
      expect(signal.limit.length).toBeGreaterThan(20);
      expect(signal.reading.toLowerCase()).not.toMatch(
        /probability|certified|ai score|detector score|this (file|track|recording) is (ai|human)/,
      );
      expect(signal.value.toLowerCase()).not.toMatch(/likely|verdict/);
    }
  });
});
