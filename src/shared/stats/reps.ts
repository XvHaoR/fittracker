const TIME_UNIT_RE = /秒|分钟|小时|[^a-zA-Z]s\b|\bs\b|mins?\b|hours?\b/i;

/**
 * Parse a free-form reps string into a best-guess rep count.
 * Rules: empty/null → null; time-based units (e.g. "60秒") → null;
 * ranges "10-12" / "8~12" → the upper bound (12); otherwise the last number
 * (handles "10/10" → 10, "3组x12" → 12, "10,8" → 8).
 */
export function parseReps(repsText: string | null): number | null {
  if (!repsText) {
    return null;
  }
  const trimmed = repsText.trim();
  if (!trimmed) {
    return null;
  }
  if (TIME_UNIT_RE.test(trimmed)) {
    return null;
  }
  const rangeMatch = trimmed.match(/(\d+)\s*[-~]\s*(\d+)/);
  if (rangeMatch) {
    return Number.parseInt(rangeMatch[2], 10);
  }
  const numbers = trimmed.match(/\d+/g);
  if (!numbers || numbers.length === 0) {
    return null;
  }
  return Number.parseInt(numbers[numbers.length - 1], 10);
}
