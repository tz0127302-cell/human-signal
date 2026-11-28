import { describe, expect, it } from "vitest";
import { fftInPlace } from "../src/lib/fft";

describe("fft", () => {
  it("puts a bin-centered cosine into that bin", () => {
    const n = 64;
    const bin = 5;
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.cos((2 * Math.PI * bin * i) / n);
    fftInPlace(re, im);

    const atBin = Math.hypot(re[bin], im[bin]);
    let elsewhere = 0;
    for (let i = 0; i < n; i++) {
      if (i === bin || i === n - bin) continue;
      elsewhere += Math.hypot(re[i], im[i]);
    }
    expect(atBin).toBeGreaterThan(n / 4);
    expect(elsewhere).toBeLessThan(1e-6);
  });
});
