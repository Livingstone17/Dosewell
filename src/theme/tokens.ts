/** Design tokens shared by every theme. Spacing uses a 4-point scale. */

export const spacing = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export type SpacingToken = keyof typeof spacing;

export const radii = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

/** Minimum touch target in density-independent pixels (48dp). */
export const touchTarget = 48;

/** Base font sizes before the in-app text scale. System font scaling still applies. */
export const fontSizes = {
  caption: 13,
  small: 15,
  body: 17,
  label: 16,
  subtitle: 19,
  title: 24,
  heading: 30,
  display: 36,
} as const;

export type FontSizeToken = keyof typeof fontSizes;

export const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const iconSizes = {
  sm: 18,
  md: 22,
  lg: 28,
  xl: 36,
} as const;

/** Line height multiplier applied to every scaled font size. */
export const lineHeightRatio = 1.35;

/** Reusable layout limits. */
export const layout = {
  maxContentWidth: 720,
  screenPadding: spacing.lg,
  cardGap: spacing.md,
  sectionGap: spacing.xl,
} as const;
