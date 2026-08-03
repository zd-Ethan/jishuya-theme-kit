import type { ThemeArchetypeId } from './types';
import type {
  ThemeComponentTraits,
  ThemeDensity,
  ThemeElevation,
  ThemeShape,
  ThemeTypography,
} from './types';

export interface ThemeArchetype {
  typography: ThemeTypography;
  shape: ThemeShape;
  density: ThemeDensity;
  elevation: ThemeElevation;
  components: ThemeComponentTraits;
}

const SYSTEM_FONT =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const MONO_FONT = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";

const neutral: ThemeArchetype = {
  typography: {
    fontFamily: SYSTEM_FONT,
    monoFontFamily: MONO_FONT,
    baseFontSize: 14,
    lineHeight: 1.55,
    regularWeight: 400,
    strongWeight: 600,
  },
  shape: { radiusSmall: 3, radiusMedium: 6, radiusLarge: 8, borderWidth: 1 },
  density: {
    controlHeightMini: 24,
    controlHeightSmall: 28,
    controlHeightMedium: 32,
    controlHeightLarge: 36,
    compactPadding: 6,
    regularPadding: 12,
  },
  elevation: {
    low: '0 1px 3px rgba(15, 23, 42, 0.1)',
    medium: '0 4px 10px rgba(15, 23, 42, 0.12)',
    high: '0 8px 20px rgba(15, 23, 42, 0.16)',
  },
  components: { buttonRadius: 6, inputRadius: 6, cardRadius: 8, popupRadius: 8 },
};

export const THEME_ARCHETYPES: Record<ThemeArchetypeId, ThemeArchetype> = {
  neutral,
  soft: {
    ...neutral,
    shape: { radiusSmall: 6, radiusMedium: 10, radiusLarge: 14, borderWidth: 1 },
    density: { ...neutral.density, controlHeightMedium: 36, controlHeightLarge: 40 },
    elevation: {
      low: '0 1px 3px rgba(30, 41, 59, 0.08)',
      medium: '0 4px 8px rgba(30, 41, 59, 0.1)',
      high: '0 8px 16px rgba(30, 41, 59, 0.14)',
    },
    components: { buttonRadius: 10, inputRadius: 10, cardRadius: 14, popupRadius: 12 },
  },
  enterprise: {
    ...neutral,
    typography: { ...neutral.typography, lineHeight: 1.5 },
    shape: { radiusSmall: 0, radiusMedium: 2, radiusLarge: 4, borderWidth: 1 },
    density: { ...neutral.density, controlHeightMedium: 40, controlHeightLarge: 44 },
    elevation: { low: 'none', medium: 'none', high: '0 4px 8px rgba(0, 0, 0, 0.16)' },
    components: { buttonRadius: 0, inputRadius: 0, cardRadius: 0, popupRadius: 2 },
  },
  terminal: {
    ...neutral,
    typography: { ...neutral.typography, lineHeight: 1.5 },
    shape: { radiusSmall: 2, radiusMedium: 4, radiusLarge: 6, borderWidth: 1 },
    density: { ...neutral.density, controlHeightSmall: 26, controlHeightMedium: 30 },
    elevation: {
      low: '0 1px 2px rgba(0, 0, 0, 0.28)',
      medium: '0 4px 8px rgba(0, 0, 0, 0.32)',
      high: '0 8px 16px rgba(0, 0, 0, 0.4)',
    },
    components: { buttonRadius: 3, inputRadius: 3, cardRadius: 4, popupRadius: 4 },
  },
  immersive: {
    ...neutral,
    typography: { ...neutral.typography, strongWeight: 700 },
    shape: { radiusSmall: 4, radiusMedium: 8, radiusLarge: 12, borderWidth: 1 },
    density: { ...neutral.density, controlHeightMedium: 36, controlHeightLarge: 44 },
    elevation: {
      low: '0 2px 6px rgba(0, 0, 0, 0.28)',
      medium: '0 8px 12px rgba(0, 0, 0, 0.36)',
      high: '0 8px 24px rgba(0, 0, 0, 0.5)',
    },
    components: { buttonRadius: 9999, inputRadius: 9999, cardRadius: 8, popupRadius: 8 },
  },
  precision: {
    ...neutral,
    typography: { ...neutral.typography, baseFontSize: 13, lineHeight: 1.5 },
    shape: { radiusSmall: 2, radiusMedium: 4, radiusLarge: 6, borderWidth: 1 },
    density: {
      ...neutral.density,
      controlHeightMini: 24,
      controlHeightSmall: 26,
      controlHeightMedium: 30,
      controlHeightLarge: 34,
      compactPadding: 4,
      regularPadding: 10,
    },
    components: { buttonRadius: 3, inputRadius: 3, cardRadius: 4, popupRadius: 4 },
  },
  retro: {
    ...neutral,
    typography: {
      fontFamily: "Arial, 'Microsoft YaHei', sans-serif",
      monoFontFamily: MONO_FONT,
      baseFontSize: 12,
      lineHeight: 1.4,
      regularWeight: 400,
      strongWeight: 700,
    },
    shape: { radiusSmall: 0, radiusMedium: 2, radiusLarge: 4, borderWidth: 2 },
    density: {
      controlHeightMini: 24,
      controlHeightSmall: 26,
      controlHeightMedium: 28,
      controlHeightLarge: 32,
      compactPadding: 4,
      regularPadding: 8,
    },
    elevation: {
      low: '1px 1px 0 rgba(0, 0, 0, 0.42)',
      medium: '2px 2px 0 rgba(0, 0, 0, 0.48)',
      high: '3px 3px 0 rgba(0, 0, 0, 0.56)',
    },
    components: { buttonRadius: 0, inputRadius: 0, cardRadius: 2, popupRadius: 2 },
  },
};
