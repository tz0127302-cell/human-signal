import { useEffect, useRef } from "react";
import type { ThemeName } from "../types";

export function Waveform({
  peaks,
  progress,
  theme,
}: {
  peaks: number[];
  progress: number;
  theme: ThemeName;
}) {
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

      const ink = cssColor("--ink", "#1a140e");
      const paper = cssColor("--paper-2", "#e7dcc8");
      const mark = cssColor("--vermillion", "#b4331f");
      context.fillStyle = paper;
      context.fillRect(0, 0, width, height);

      const mid = height / 2;
      context.strokeStyle = theme === "night" ? "rgba(243,234,220,0.25)" : "rgba(26,20,14,0.2)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(0, mid);
      context.lineTo(width, mid);
      context.stroke();

      if (peaks.length === 0) return;
      context.fillStyle = ink;
      context.beginPath();
      context.moveTo(0, mid);
      for (let i = 0; i < peaks.length; i++) {
        const x = (i / (peaks.length - 1 || 1)) * width;
        const amp = Math.min(1, peaks[i]) * (height * 0.46);
        context.lineTo(x, mid - amp);
      }
      for (let i = peaks.length - 1; i >= 0; i--) {
        const x = (i / (peaks.length - 1 || 1)) * width;
        const amp = Math.min(1, peaks[i]) * (height * 0.46);
        context.lineTo(x, mid + amp);
      }
      context.closePath();
      context.fill();

      if (progress > 0) {
        const x = Math.min(width, progress * width);
        context.strokeStyle = mark;
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(x, 6);
        context.lineTo(x, height - 6);
        context.stroke();
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [peaks, progress, theme]);

  return (
    <canvas
      ref={ref}
      className="plot"
      role="img"
      aria-label="Waveform. Louder passages rise farther from the center line."
    />
  );
}

function cssColor(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}
