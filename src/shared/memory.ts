export const MEMORY_BUDGET = {
  scrollbackLines: 2000,
  minScrollbackLines: 100,
  maxScrollbackLines: 10_000,
  outputRingBytes: 2 * 1024 * 1024,
  maxSessions: 12,
  idlePssMb: 180,
  sixTabsPssMb: 400,
} as const;

export function clampScrollback(lines: number): number {
  if (!Number.isFinite(lines)) return MEMORY_BUDGET.scrollbackLines;
  return Math.min(
    Math.max(Math.trunc(lines), MEMORY_BUDGET.minScrollbackLines),
    MEMORY_BUDGET.maxScrollbackLines,
  );
}
