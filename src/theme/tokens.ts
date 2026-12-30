export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  primary: string;
  primaryContrast: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  income: string;
  expense: string;
  borrowed: string;
  lent: string;
}

export const LightColors: ThemeColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#F1F5F9',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  border: '#E2E8F0',
  primary: '#0F766E',
  primaryContrast: '#FFFFFF',
  success: '#16A34A',
  warning: '#D97706',
  danger: '#DC2626',
  info: '#0284C7',
  income: '#15803D',
  expense: '#E11D48',
  borrowed: '#D97706',
  lent: '#2563EB',
};

export const DarkColors: ThemeColors = {
  background: '#0B1120',
  surface: '#111827',
  surfaceElevated: '#1E293B',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  border: '#1E293B',
  primary: '#14B8A6',
  primaryContrast: '#042F2E',
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
  info: '#38BDF8',
  income: '#4ADE80',
  expense: '#FB7185',
  borrowed: '#FBBF24',
  lent: '#60A5FA',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
};
