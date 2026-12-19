import { THEME_ARCHETYPES } from './archetypes';
import { contrastRatio, mixColors } from './color';
import type {
  ThemeColors,
  ThemeCompatibility,
  ThemeRecipe,
  ThemeRecipePatch,
} from './types';

const DEFAULT_COMPATIBILITY: Omit<ThemeCompatibility, 'sourcePath'> = {
  sourceHash: 'pending-import',
  fontFallback: '使用主题声明中的系统字体回退栈',
  arco: '2.58.x',
  naive: '2.44.x',
  vxeLegacy: 'vxe-pc-ui 4.13.x / vxe-table 4.18.x',
  vxeCurrent: 'vxe-pc-ui 4.15.x / vxe-table 4.19.x',
};

function ensureReadableText(
  color: string,
  backgrounds: string[],
  fallback: string,
  minimumRatio = 4.5,
): string {
  if (backgrounds.every((background) => contrastRatio(color, background) >= minimumRatio)) {
    return color;
  }
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixColors(color, fallback, step / 20);
    if (backgrounds.every((background) => contrastRatio(candidate, background) >= minimumRatio)) {
      return candidate;
    }
  }
  return fallback;
}

function resolveOnPrimary(color: string, primary: string): string {
  if (contrastRatio(color, primary) >= 4.5) return color;
  return contrastRatio('#000000', primary) >= contrastRatio('#ffffff', primary)
    ? '#000000'
    : '#ffffff';
}

function deriveColors(patch: ThemeRecipePatch): ThemeColors {
  const { appearance } = patch;
  const primary = patch.colors.primary;
  const canvas = patch.colors.canvas;
  const textPrimary = patch.colors.textPrimary;
  const light = appearance === 'light';

  const derived: ThemeColors = {
    primary,
    primaryHover: mixColors(primary, light ? '#ffffff' : '#ffffff', light ? 0.18 : 0.2),
    primaryPressed: mixColors(primary, '#000000', light ? 0.18 : 0.12),
    primarySoft: mixColors(primary, canvas, light ? 0.88 : 0.76),
    onPrimary: '#ffffff',
    canvas,
    surface: light ? mixColors(canvas, textPrimary, 0.02) : mixColors(canvas, '#ffffff', 0.04),
    surfaceRaised: light
      ? mixColors(canvas, textPrimary, 0.035)
      : mixColors(canvas, '#ffffff', 0.08),
    surfaceMuted: light
      ? mixColors(canvas, textPrimary, 0.06)
      : mixColors(canvas, '#ffffff', 0.12),
    textPrimary,
    textSecondary: mixColors(textPrimary, canvas, light ? 0.34 : 0.28),
    textMuted: mixColors(textPrimary, canvas, light ? 0.5 : 0.46),
    border: mixColors(textPrimary, canvas, light ? 0.82 : 0.72),
    borderStrong: mixColors(textPrimary, canvas, light ? 0.68 : 0.56),
    focus: primary,
    success: light ? '#18a058' : '#63e2b7',
    warning: light ? '#d97706' : '#f2c97d',
    error: light ? '#d03050' : '#e88080',
    info: light ? '#2080f0' : '#70c0e8',
  };
  const colors = Object.assign(derived, patch.colors);
  const textBackgrounds = [colors.canvas, colors.surface, colors.surfaceRaised];
  colors.onPrimary = resolveOnPrimary(colors.onPrimary, colors.primary);
  colors.textSecondary = ensureReadableText(
    colors.textSecondary,
    textBackgrounds,
    colors.textPrimary,
  );
  colors.textMuted = ensureReadableText(colors.textMuted, textBackgrounds, colors.textPrimary);
  return colors;
}

/** 将主题母版与单主题差异合并为完整 Recipe。 */
export function createThemeRecipe(patch: ThemeRecipePatch): ThemeRecipe {
  const archetype = THEME_ARCHETYPES[patch.archetype];

  return {
    ...patch,
    tags: [...new Set(patch.tags ?? [])],
    colors: deriveColors(patch),
    typography: { ...archetype.typography, ...patch.typography },
    shape: { ...archetype.shape, ...patch.shape },
    density: { ...archetype.density, ...patch.density },
    elevation: { ...archetype.elevation, ...patch.elevation },
    components: { ...archetype.components, ...patch.components },
    compatibility: {
      ...DEFAULT_COMPATIBILITY,
      ...patch.compatibility,
    },
  };
}
