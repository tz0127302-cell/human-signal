import { englishDeclaration, type DeclarationCopy, type HumanSignalDocument } from "./declaration";

export function badgeSvg(document: HumanSignalDocument, copy: DeclarationCopy = englishDeclaration): string {
  const title = clip(document.work.title.trim() || copy.untitled, 46);
  const artist = clip(document.work.artist.trim() || copy.unknownArtist, 46);
  const declarant = clip(document.declaration.declarant.trim() || copy.badgeUnnamed, 28);
  const date = clip(document.declaration.date.trim() || copy.badgeUndated, 24);
  const line = document.declaration.aiUse === "assistance" ? copy.badgeAssist : copy.badgeNone;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="420" viewBox="0 0 720 420" role="img" aria-label="${escapeXml(copy.badgeAria)}">
  <rect width="720" height="420" fill="#f2eadb"/>
  <rect x="18" y="18" width="684" height="384" fill="none" stroke="#1a140e" stroke-width="2.5"/>
  <rect x="26" y="26" width="668" height="368" fill="none" stroke="#1a140e" stroke-width="0.75"/>
  <g fill="none" stroke="#b4331f" stroke-width="1.4">
    <circle cx="58" cy="58" r="11"/>
    <path d="M58 42 v6 M58 68 v6 M42 58 h6 M68 58 h6"/>
  </g>
  <text x="80" y="64" fill="#1a140e" font-family="${copy.badgeFont}" font-size="22" letter-spacing="${copy.badgeBrandTracking}">${escapeXml(copy.badgeBrand)}</text>
  <text x="692" y="64" text-anchor="end" fill="#8c2414" font-family="${copy.badgeMono}" font-size="13" letter-spacing="${copy.badgeStampTracking}">${escapeXml(copy.badgeStamp)}</text>
  <line x1="48" y1="86" x2="672" y2="86" stroke="#1a140e" stroke-width="1"/>
  <text x="48" y="150" fill="#1a140e" font-family="${copy.badgeFont}" font-size="54">${escapeXml(copy.badgeHuman)}</text>
  <text x="48" y="184" fill="#8c2414" font-family="${copy.badgeMono}" font-size="15" letter-spacing="${copy.badgeLineTracking}">${escapeXml(line)}</text>
  <line x1="48" y1="206" x2="220" y2="206" stroke="#1a140e" stroke-width="1"/>
  <text x="48" y="252" fill="#1a140e" font-family="${copy.badgeFont}" font-size="28">${escapeXml(title)}</text>
  <text x="48" y="286" fill="#3f362d" font-family="${copy.badgeFont}" font-size="20">${escapeXml(artist)}</text>
  <text x="48" y="338" fill="#1a140e" font-family="${copy.badgeMono}" font-size="14">${escapeXml(date)}  ·  ${escapeXml(declarant)}</text>
  <text x="48" y="366" fill="#8c2414" font-family="${copy.badgeFont}" font-size="15" font-style="italic">${escapeXml(copy.badgeLimit)}</text>
</svg>
`;
}

export function inlineBadgeSvg(document: HumanSignalDocument, copy: DeclarationCopy = englishDeclaration): string {
  return badgeSvg(document, copy).replace(/^<\?xml[^>]*>\s*/, "");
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
