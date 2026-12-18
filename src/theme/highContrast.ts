import type { ThemeColors } from './light';

/**
 * High-contrast theme: white and yellow on black, with strong borders.
 * Meets WCAG AAA contrast for text. Used regardless of light/dark preference.
 */
export const highContrastColors: ThemeColors = {
  background: '#000000',
  surface: '#000000',
  surfaceAlt: '#1A1A1A',
  text: '#FFFFFF',
  textSecondary: '#F2F2F2',
  border: '#FFFFFF',
  borderStrong: '#FFFFFF',
  primary: '#FFD400',
  onPrimary: '#000000',
  primarySoft: '#2B2500',
  onPrimarySoft: '#FFE57F',
  success: '#7CFF9B',
  successSoft: '#00230B',
  onSuccessSoft: '#B8FFC9',
  warning: '#FFD400',
  warningSoft: '#2B2500',
  onWarningSoft: '#FFE57F',
  danger: '#FF9E96',
  dangerSoft: '#3A0000',
  onDangerSoft: '#FFC8C2',
  info: '#8FD3FF',
  infoSoft: '#001E33',
  onInfoSoft: '#C2E7FF',
  focus: '#FFD400',
  disabled: '#4D4D4D',
  onDisabled: '#E0E0E0',
  overlay: 'rgba(0, 0, 0, 0.85)',
  shadow: '#000000',
};
