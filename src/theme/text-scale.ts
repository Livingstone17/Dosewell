/** In-app text size choices. Multiplied on top of the system font scale. */
export const TEXT_SCALE_OPTIONS = [
  { value: 1, label: 'Standard' },
  { value: 1.15, label: 'Large' },
  { value: 1.3, label: 'Larger' },
  { value: 1.5, label: 'Largest' },
] as const;

export const MIN_TEXT_SCALE = 1;
export const MAX_TEXT_SCALE = 1.5;

export function clampTextScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_TEXT_SCALE, Math.max(MIN_TEXT_SCALE, value));
}

/** Scales a base font size by the in-app text scale, rounded to whole points. */
export function scaleFontSize(baseSize: number, textScale: number): number {
  return Math.round(baseSize * clampTextScale(textScale));
}
