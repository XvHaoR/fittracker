export interface CompletionInput {
  plannedSets: number | null;
  plannedReps: string | null;
  /** 0 = 未填写（步进器哨兵）。 */
  completedSets: number;
  completedReps: number;
  weightValue: number;
  note: string;
}

export type CompletionFocus =
  'upper_body' | 'lower_body' | 'full_body' | 'run' | 'recovery' | 'rest';

/** 完成率 0..1：已完成组数 / 计划组数；部分填写（次数/重量/备注任一非空）记 1 组。 */
export function computeCompletionRatio(
  items: CompletionInput[],
  focusType: CompletionFocus
): number {
  if (focusType === 'rest' || focusType === 'recovery' || focusType === 'run') {
    return 1;
  }
  if (!items.length) {
    return 0;
  }
  let plannedTotal = 0;
  let completedTotal = 0;
  for (const item of items) {
    const plannedSets = item.plannedSets || 1;
    const completedSets = item.completedSets > 0 ? item.completedSets : null;
    const hasPartialEntry = Boolean(
      item.completedReps > 0 || item.weightValue > 0 || item.note.trim()
    );
    plannedTotal += plannedSets;
    completedTotal += completedSets ?? (hasPartialEntry ? Math.min(1, plannedSets) : 0);
  }
  return plannedTotal ? Math.max(0, Math.min(1, completedTotal / plannedTotal)) : 0;
}

/** 计划未指定时长时的启发式分钟数。 */
export function estimateDurationFromItems(
  items: CompletionInput[],
  focusType: CompletionFocus
): number {
  if (focusType === 'run') return 35;
  if (focusType === 'recovery' || focusType === 'rest') return 20;
  if (!items.length) return 30;
  return Math.max(30, items.length * 10);
}
