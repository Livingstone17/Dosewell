import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';
import type { ThemePreference } from '@/types';

import { darkColors } from './dark';
import { highContrastColors } from './highContrast';
import { lightColors, type ThemeColors } from './light';
import { clampTextScale, scaleFontSize } from './text-scale';
import {
  fontSizes,
  fontWeights,
  iconSizes,
  layout,
  lineHeightRatio,
  radii,
  spacing,
  touchTarget,
  type FontSizeToken,
} from './tokens';

export interface AppTheme {
  /** Effective light/dark scheme (follows the system when preference is "system"). */
  scheme: 'light' | 'dark';
  isHighContrast: boolean;
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  fontWeights: typeof fontWeights;
  iconSizes: typeof iconSizes;
  layout: typeof layout;
  touchTarget: number;
  textScale: number;
  /** Scaled font size for a token. */
  fontSize: (token: FontSizeToken) => number;
  /** Line height for a font token. */
  lineHeight: (token: FontSizeToken) => number;
  /** Scales an icon size with the text scale so icons keep pace with large text. */
  iconSize: (base: number) => number;
}

export function buildTheme(
  scheme: 'light' | 'dark',
  highContrast: boolean,
  textScale: number,
): AppTheme {
  const scale = clampTextScale(textScale);
  const colors = highContrast
    ? highContrastColors
    : scheme === 'dark'
      ? darkColors
      : lightColors;
  const fontSize = (token: FontSizeToken): number => scaleFontSize(fontSizes[token], scale);
  return {
    scheme,
    isHighContrast: highContrast,
    colors,
    spacing,
    radii,
    fontWeights,
    iconSizes,
    layout,
    touchTarget,
    textScale: scale,
    fontSize,
    lineHeight: (token) => Math.round(fontSize(token) * lineHeightRatio),
    iconSize: (base) => Math.round(base * Math.min(scale, 1.3)),
  };
}

function resolveScheme(preference: ThemePreference, systemScheme: string | null | undefined): 'light' | 'dark' {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function useTheme(): AppTheme {
  const systemScheme = useColorScheme();
  const preference = useSettingsStore((state) => state.settings.theme);
  const highContrast = useSettingsStore((state) => state.settings.highContrast);
  const textScale = useSettingsStore((state) => state.settings.textScale);

  const scheme = resolveScheme(preference, systemScheme);

  return useMemo(
    () => buildTheme(scheme, highContrast, textScale),
    [scheme, highContrast, textScale],
  );
}
