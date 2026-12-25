import { readableTextColor, withAlpha } from '../color';
import type { ThemeRecipe } from '../types';

/** 生成业务组件可直接使用的语义 CSS 变量。 */
export function createSemanticCss(theme: ThemeRecipe): string {
  const { colors, components, density, elevation, shape, typography } = theme;
  return `:root {
  color-scheme: ${theme.appearance};
  --theme-id: '${theme.id}';
  --theme-bg-app: ${colors.canvas};
  --theme-bg-panel: ${colors.surface};
  --theme-bg-elevated: ${colors.surfaceRaised};
  --theme-bg-muted: ${colors.surfaceMuted};
  --theme-text-primary: ${colors.textPrimary};
  --theme-text-secondary: ${colors.textSecondary};
  --theme-text-muted: ${colors.textMuted};
  --theme-text-accent: ${readableTextColor(colors.primary, colors.surface)};
  --theme-text-on-muted: ${readableTextColor(colors.textPrimary, colors.surfaceMuted)};
  --theme-caption-on-muted: ${readableTextColor(colors.textMuted, colors.surfaceMuted)};
  --theme-border: ${colors.border};
  --theme-border-strong: ${colors.borderStrong};
  --theme-primary: ${colors.primary};
  --theme-primary-hover: ${colors.primaryHover};
  --theme-primary-pressed: ${colors.primaryPressed};
  --theme-primary-soft: ${colors.primarySoft};
  --theme-on-primary: ${colors.onPrimary};
  --theme-focus-ring: ${withAlpha(colors.focus, 0.34)};
  --theme-success: ${colors.success};
  --theme-warning: ${colors.warning};
  --theme-error: ${colors.error};
  --theme-info: ${colors.info};
  --theme-font-family: ${typography.fontFamily};
  --theme-font-family-mono: ${typography.monoFontFamily};
  --theme-font-size: ${typography.baseFontSize}px;
  --theme-line-height: ${typography.lineHeight};
  --theme-font-weight: ${typography.regularWeight};
  --theme-font-weight-strong: ${typography.strongWeight};
  --theme-radius-small: ${shape.radiusSmall}px;
  --theme-radius-medium: ${shape.radiusMedium}px;
  --theme-radius-large: ${shape.radiusLarge}px;
  --theme-border-width: ${shape.borderWidth}px;
  --theme-button-radius: ${components.buttonRadius}px;
  --theme-input-radius: ${components.inputRadius}px;
  --theme-card-radius: ${components.cardRadius}px;
  --theme-popup-radius: ${components.popupRadius}px;
  --theme-control-height-mini: ${density.controlHeightMini}px;
  --theme-control-height-small: ${density.controlHeightSmall}px;
  --theme-control-height-medium: ${density.controlHeightMedium}px;
  --theme-control-height-large: ${density.controlHeightLarge}px;
  --theme-shadow-low: ${elevation.low};
  --theme-shadow-medium: ${elevation.medium};
  --theme-shadow-high: ${elevation.high};
}
`;
}
