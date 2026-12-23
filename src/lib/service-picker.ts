export interface PickerTexts {
  /** Nothing chosen yet. */
  empty: string;
  /** Every option chosen. */
  all: string;
}

/** What the closed picker says: the invitation, the chosen names or "all of them". */
export function pickerSummary(
  chosen: readonly string[],
  total: number,
  { empty, all }: PickerTexts,
): string {
  if (chosen.length === 0) return empty;
  return chosen.length === total ? all : chosen.join(', ');
}

/** State of "Select all": checked with every option, mixed with only some. */
export function selectAllState(chosen: number, total: number) {
  return { checked: total > 0 && chosen === total, indeterminate: chosen > 0 && chosen < total };
}
