/** Number of decimal places implied by a step value (e.g. 2.5 → 1, 0.25 → 2). */
export function decimalPlaces(step: number): number {
  if (!Number.isFinite(step)) return 0;
  const s = String(step).toLowerCase();
  if (s.includes('e')) {
    const exp = Number.parseInt(s.split('e')[1], 10);
    return exp < 0 ? -exp : 0;
  }
  const parts = s.split('.');
  return parts.length > 1 ? parts[1].length : 0;
}

/** Round to the step's decimal places, killing float drift (0.1 + 0.2 → 0.3). */
export function stepperRound(value: number, step: number, decimals?: number): number {
  const d = decimals ?? decimalPlaces(step);
  const factor = Math.pow(10, d);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function clampValue(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}
