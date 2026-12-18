export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textSecondary: string;
  border: string;
  borderStrong: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  onPrimarySoft: string;
  success: string;
  successSoft: string;
  onSuccessSoft: string;
  warning: string;
  warningSoft: string;
  onWarningSoft: string;
  danger: string;
  dangerSoft: string;
  onDangerSoft: string;
  info: string;
  infoSoft: string;
  onInfoSoft: string;
  focus: string;
  disabled: string;
  onDisabled: string;
  overlay: string;
  shadow: string;
}

/** Light theme. Text/background pairs meet WCAG AA (4.5:1) or better. */
export const lightColors: ThemeColors = {
  background: '#F6F9F8',
  surface: '#FFFFFF',
  surfaceAlt: '#EAF1EF',
  text: '#0F1F1C',
  textSecondary: '#44534F',
  border: '#C4D2CE',
  borderStrong: '#7E938D',
  primary: '#0B6B60',
  onPrimary: '#FFFFFF',
  primarySoft: '#D9F0EC',
  onPrimarySoft: '#06453E',
  success: '#14653A',
  successSoft: '#DDF3E5',
  onSuccessSoft: '#0B4226',
  warning: '#7A4800',
  warningSoft: '#FCEFD5',
  onWarningSoft: '#5A3500',
  danger: '#A11B14',
  dangerSoft: '#FBE3E1',
  onDangerSoft: '#7A120D',
  info: '#17518F',
  infoSoft: '#E0ECF9',
  onInfoSoft: '#0F3763',
  focus: '#0B6B60',
  disabled: '#C9D3D0',
  onDisabled: '#4F5C59',
  overlay: 'rgba(6, 20, 18, 0.45)',
  shadow: '#0F1F1C',
};
