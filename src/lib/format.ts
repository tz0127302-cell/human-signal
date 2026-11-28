export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "—";
  const total = Math.round(seconds * 100) / 100;
  const minutes = Math.floor(total / 60);
  const remain = total - minutes * 60;
  const whole = Math.floor(remain);
  const frac = Math.round((remain - whole) * 100);
  const carry = frac === 100 ? 1 : 0;
  const shownFrac = frac === 100 ? 0 : frac;
  const shownWhole = whole + carry;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m ${shownWhole}.${String(shownFrac).padStart(2, "0")}s`;
  }
  return `${minutes}:${String(shownWhole).padStart(2, "0")}.${String(shownFrac).padStart(2, "0")}`;
}

export function formatSampleRate(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return "—";
  return `${Math.round(rate).toLocaleString("en-US")} Hz`;
}

export function formatDb(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return "−∞ dBFS";
  const rounded = value.toFixed(digits);
  const signed = value > 0 ? `+${rounded}` : rounded;
  return `${signed.replace("-", "−")} dBFS`;
}

export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio)) return "—";
  if (ratio > 0 && ratio < 0.00005) return "< 0.01%";
  return `${(ratio * 100).toFixed(2)}%`;
}

export function formatRatio(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

export function minus(value: string): string {
  return value.replace(/-/g, "−");
}

export function sha256Groups(hex: string): string {
  return hex.replace(/(.{8})/g, "$1 ").trim();
}
