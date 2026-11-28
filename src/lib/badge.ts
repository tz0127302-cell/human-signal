import type { HumanSignalDocument } from "./declaration";

export function badgeSvg(document: HumanSignalDocument): string {
  const title = clip(document.work.title.trim() || "Untitled", 46);
  const artist = clip(document.work.artist.trim() || "Unknown artist", 46);
  const declarant = clip(document.declaration.declarant.trim() || "Unnamed declarant", 28);
  const date = clip(document.declaration.date.trim() || "Undated", 16);
  const assisted = document.declaration.aiUse === "assistance";
  const line = assisted ? "AI-ASSISTED, NOT THE SOLE OUTPUT" : "NO GENERATIVE SYSTEM CLAIMED";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="420" viewBox="0 0 720 420" role="img" aria-label="Human Signal self-attestation badge">
  <rect width="720" height="420" fill="#f2eadb"/>
  <rect x="18" y="18" width="684" height="384" fill="none" stroke="#1a140e" stroke-width="2.5"/>
  <rect x="26" y="26" width="668" height="368" fill="none" stroke="#1a140e" stroke-width="0.75"/>
  <g fill="none" stroke="#b4331f" stroke-width="1.4">
    <circle cx="58" cy="58" r="11"/>
    <path d="M58 42 v6 M58 68 v6 M42 58 h6 M68 58 h6"/>
  </g>
  <text x="80" y="64" fill="#1a140e" font-family="Georgia, 'Iowan Old Style', Palatino, 'Palatino Linotype', serif" font-size="22" letter-spacing="2">HUMAN SIGNAL</text>
  <text x="692" y="64" text-anchor="end" fill="#8c2414" font-family="ui-monospace, 'IBM Plex Mono', monospace" font-size="13" letter-spacing="1.5">SELF-ATTESTED</text>
  <line x1="48" y1="86" x2="672" y2="86" stroke="#1a140e" stroke-width="1"/>
  <text x="48" y="150" fill="#1a140e" font-family="Georgia, 'Iowan Old Style', Palatino, serif" font-size="54">Human-made</text>
  <text x="48" y="184" fill="#8c2414" font-family="ui-monospace, 'IBM Plex Mono', monospace" font-size="15" letter-spacing="1.2">${escapeXml(line)}</text>
  <line x1="48" y1="206" x2="220" y2="206" stroke="#1a140e" stroke-width="1"/>
  <text x="48" y="252" fill="#1a140e" font-family="Georgia, Palatino, serif" font-size="28">${escapeXml(title)}</text>
  <text x="48" y="286" fill="#3f362d" font-family="Georgia, Palatino, serif" font-size="20">${escapeXml(artist)}</text>
  <text x="48" y="338" fill="#1a140e" font-family="ui-monospace, 'IBM Plex Mono', monospace" font-size="14">${escapeXml(date)}  ·  ${escapeXml(declarant)}</text>
  <text x="48" y="366" fill="#8c2414" font-family="Georgia, Palatino, serif" font-size="15" font-style="italic">Not a detection result. Not a certificate.</text>
</svg>
`;
}

export function inlineBadgeSvg(document: HumanSignalDocument): string {
  return badgeSvg(document).replace(/^<\?xml[^>]*>\s*/, "");
}

function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, max - 1).trimEnd()}…`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
