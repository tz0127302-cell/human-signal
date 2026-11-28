import { fill } from "../lib/heuristics";
import type { ContainerNote } from "../lib/metadata";
import type { Messages } from "./en";

export function noteText(note: ContainerNote, m: Messages): string {
  const notes = m.notes;
  switch (note.code) {
    case "metadata-partial":
      return notes.metadataPartial;
    case "id3-header":
      return fill(notes.id3Header, { version: note.version, bytes: note.bytes.toLocaleString(m.signals.numberLocale) });
    case "id3-unsupported":
      return fill(notes.id3Unsupported, { version: note.version });
    case "id3-unsync":
      return notes.id3Unsync;
    case "id3v1":
      return notes.id3v1;
    case "flac-truncated":
      return notes.flacTruncated;
    case "opus":
      return notes.opus;
    case "vorbis":
      return notes.vorbis;
    case "ogg-none":
      return notes.oggNone;
    case "mp4-none":
      return notes.mp4None;
    case "aiff":
      return notes.aiff;
  }
}

export function displayTagLabel(label: string, m: Messages): string {
  if (label.startsWith("Comment (") && label.endsWith(")")) {
    return fill(m.inspect.commentNamed, { name: label.slice("Comment (".length, -1) });
  }
  const known = m.tagLabels[label as keyof Messages["tagLabels"]];
  return known ?? label;
}

export function displayMatch(matched: string, m: Messages): string {
  const known = m.matches[matched as keyof Messages["matches"]];
  return known ?? matched;
}

export function countdownLine(days: number, m: Messages): string {
  if (days > 1) return fill(m.chrome.days, { days });
  if (days === 1) return m.chrome.tomorrow;
  if (days === 0) return m.chrome.today;
  return m.chrome.since;
}
