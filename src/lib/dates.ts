/** Calendar days from `now` until 9 December 2026, in the viewer's local calendar. */
export function daysUntilTidalRemoval(now = new Date()): number {
  const target = Date.UTC(2026, 11, 9);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86_400_000);
}

export function removalCountdown(now = new Date()): string {
  const days = daysUntilTidalRemoval(now);
  if (days > 1) return `${days} days until 9 December 2026`;
  if (days === 1) return "Tomorrow, 9 December 2026";
  if (days === 0) return "9 December 2026 is today";
  return "In force since 9 December 2026";
}
