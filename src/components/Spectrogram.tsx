import { useEffect, useRef } from "react";
import type { SpectrogramData } from "../lib/spectrogram";
import type { ThemeName } from "../types";

export function Spectrogram({ data, theme }: { data: SpectrogramData; theme: ThemeName }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const draw = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width === 0 || height === 0) return;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.floor(width * ratio);
      canvas.height = Math.floor(height * ratio);
      const context = canvas.getContext("2d");
      if (!context) return;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);

      const rows = 180;
      const plot = document.createElement("canvas");
      plot.width = data.columns;
      plot.height = rows;
      const plotContext = plot.getContext("2d");
      if (!plotContext) return;
      const image = plotContext.createImageData(data.columns, rows);
      const minHz = Math.min(40, data.nyquist / 4);
      const samples: number[] = [];
      const bins = new Uint16Array(rows);
      for (let y = 0; y < rows; y++) {
        const fraction = 1 - y / (rows - 1);
        const hz = minHz * (data.nyquist / minHz) ** fraction;
        bins[y] = clamp(Math.round((hz / data.nyquist) * (data.rows - 1)), 0, data.rows - 1);
      }
      for (let x = 0; x < data.columns; x++) {
        for (let y = 0; y < rows; y++) samples.push(data.values[x * data.rows + bins[y]]);
      }
      samples.sort((a, b) => a - b);
      const low = samples[Math.floor(samples.length * 0.08)] ?? -8;
      const high = samples[Math.floor(samples.length * 0.995)] ?? 0;
      const span = high - low || 1;

      for (let x = 0; x < data.columns; x++) {
        for (let y = 0; y < rows; y++) {
          const raw = data.values[x * data.rows + bins[y]];
          const t = clamp((raw - low) / span, 0, 1);
          const [r, g, b] = ramp(t, theme);
          const index = (y * data.columns + x) * 4;
          image.data[index] = r;
          image.data[index + 1] = g;
          image.data[index + 2] = b;
          image.data[index + 3] = 255;
        }
      }
      plotContext.putImageData(image, 0, 0);
      context.imageSmoothingEnabled = true;
      context.drawImage(plot, 0, 0, width, height);
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [data, theme]);

  return (
    <canvas
      ref={ref}
      className="plot spec"
      role="img"
      aria-label={`Spectrogram. Time runs left to right for ${data.duration.toFixed(1)} seconds. Frequency is logarithmic, from about 40 hertz at the bottom to ${Math.round(data.nyquist).toLocaleString("en-US")} hertz at the top. Darker ink means more energy.`}
    />
  );
}

function ramp(t: number, theme: ThemeName): [number, number, number] {
  const stops: [number, number, number][] =
    theme === "night"
      ? [
          [22, 19, 15],
          [92, 58, 42],
          [196, 92, 62],
          [243, 228, 206],
        ]
      : [
          [242, 234, 219],
          [214, 184, 138],
          [122, 58, 40],
          [26, 20, 14],
        ];
  const scaled = t * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(scaled));
  const local = scaled - index;
  const a = stops[index];
  const b = stops[index + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * local),
    Math.round(a[1] + (b[1] - a[1]) * local),
    Math.round(a[2] + (b[2] - a[2]) * local),
  ];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
