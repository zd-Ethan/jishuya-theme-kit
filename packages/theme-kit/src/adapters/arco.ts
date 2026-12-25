import {
  chooseReadableColor,
  createColorScale,
  hexToRgb,
  readableTextColor,
  rgbToHex,
  withAlpha,
} from '../color';
import type { ThemeRecipe } from '../types';

export type ArcoLessVariables = Record<string, string>;

// Arco 预设标签独立于主题色阶。浅色依次为文字、底色、悬停底色，深色使用同一色叠加。
const TAG_PALETTE = [
  ['arcoblue', '#165dff', '#e8f3ff', '#bedaff', '#3c7eff'],
  ['green', '#00b42a', '#e8ffea', '#aff0b5', '#27c346'],
  ['orange', '#ff7d00', '#fff7e8', '#ffe4ba', '#ff9626'],
  ['red', '#f53f3f', '#ffece8', '#fdcdc5', '#f76965'],
] as const;

/** 用合成通道的上下界校验，避免提前四舍五入使临界文字误判达标。 */
function tintedText(preferred: string, surface: string, tint: string, opacity: number): string {
  const base = hexToRgb(surface);
  const overlay = hexToRgb(tint);
  const channel = (key: keyof typeof base) => base[key] + (overlay[key] - base[key]) * opacity;
  const background = (round: (value: number) => number) => rgbToHex({
    red: round(channel('red')),
    green: round(channel('green')),
    blue: round(channel('blue')),
  });
  return readableTextColor(preferred, background(Math.floor), background(Math.ceil));
}

/** 生成无法通过 Arco Less 变量独立表达的组件样式。 */
export function createArcoComponentCss(theme: ThemeRecipe): string {
  const { appearance, colors } = theme;
  const { surface, textPrimary } = colors;
  const isDark = appearance === 'dark';
  const rules = [`.arco-textarea-wrapper { border-radius: ${theme.shape.radiusMedium}px; }`];
  const addText = (selector: string, color: string) => {
    rules.push(`${selector} {\n  color: ${color};\n}`);
  };
  const onFill = (preferred: string, alpha: number) =>
    tintedText(preferred, surface, textPrimary, alpha);
  // 浅色填充的 0.065 透明度按浏览器的 8 位通道量化。
  const fill = isDark ? 0.08 : 17 / 255;
  const strongerFill = isDark ? 0.12 : 0.1;
  const enabledButton = '.arco-btn-status-normal:not(.arco-btn-disabled, .arco-btn-loading)';
  const outline = `.arco-btn-outline${enabledButton}`;
  const primaryScale = createColorScale(colors.primary, appearance);
  addText(outline, readableTextColor(colors.primary, surface));
  addText(`${outline}:hover`, readableTextColor(primaryScale[4]!, surface));
  addText(`${outline}:active`, readableTextColor(primaryScale[6]!, surface));
  for (const [selector, accent] of [
    [`.arco-btn-text${enabledButton}`, colors.primary],
    ['.arco-link-status-normal:not(.arco-link-disabled, .arco-link-loading)', colors.info],
  ] as const) {
    addText(selector, readableTextColor(accent, surface));
    addText(`${selector}:hover`, onFill(accent, fill));
    addText(`${selector}:active`, onFill(accent, strongerFill));
  }

  // 普通与错误输入框的底色不同，聚焦后都回到面板色。
  const dangerScale = createColorScale(colors.error, appearance);
  for (const [state, opacity, index] of [['', fill, 0], [':hover', strongerFill, 1]] as const) {
    const placeholders = (isError: boolean) => ['input', 'textarea'].map((type) => {
      const error = isError ? `.arco-${type}-error` : '';
      return `.arco-${type}-wrapper${error}${state}:not(:focus-within) .arco-${type}:not(:disabled)::placeholder`;
    }).join(', ');
    addText(placeholders(false), onFill(colors.textMuted, opacity));
    addText(placeholders(true), isDark
      ? tintedText(colors.textMuted, surface, colors.error, state ? 0.35 : 0.2)
      : readableTextColor(colors.textMuted, dangerScale[index]!));
  }

  for (const [name, lightText, lightBackground, lightHover, darkText] of TAG_PALETTE) {
    const selector = `.arco-tag.arco-tag-checked.arco-tag-${name}`;
    const text = isDark
      ? tintedText(darkText, surface, darkText, 0.2)
      : readableTextColor(lightText, lightBackground);
    addText(selector, text);
    addText(`${selector}.arco-tag-checkable:hover`, isDark
      ? tintedText(darkText, surface, darkText, 0.35)
      : readableTextColor(lightText, lightHover));
  }
  for (const [type, accent] of [
    ['info', colors.primary], ['success', colors.success],
    ['warning', colors.warning], ['error', colors.error],
  ] as const) {
    const alert = `.arco-alert-${type}`;
    const onAlert = (text: string) => isDark
      ? tintedText(text, surface, accent, 0.2)
      : readableTextColor(text, createColorScale(accent, appearance)[0]!);
    addText(`${alert} .arco-alert-title, ${alert} .arco-alert-content`, onAlert(textPrimary));
    addText(`${alert}.arco-alert-with-title .arco-alert-content`, onAlert(colors.textSecondary));
  }
  return rules.join('\n') + '\n';
}

function addScale(
  variables: ArcoLessVariables,
  name: 'primary' | 'link' | 'success' | 'warning' | 'danger',
  color: string,
  appearance: ThemeRecipe['appearance'],
): void {
  createColorScale(color, appearance).forEach((value, index) => {
    variables[`@${name}-${index + 1}`] = value;
    variables[`@dark-${name}-${index + 1}`] = value;
  });
}

/** 为 Arco 实色状态按钮分别选择可读文字色。 */
function addStatusButtonTextVariables(
  variables: ArcoLessVariables,
  status: 'success' | 'warning' | 'danger',
  color: string,
  theme: ThemeRecipe,
): void {
  const scale = createColorScale(color, theme.appearance);
  const states = [
    ['', scale[5]!],
    ['_hover', scale[4]!],
    ['_active', scale[6]!],
  ] as const;

  for (const [suffix, background] of states) {
    variables[`@btn-primary-color-text_${status}${suffix}`] = chooseReadableColor(
      background,
      theme.colors.onPrimary,
      [theme.colors.textPrimary],
    );
  }
}

/** 将 Theme Recipe 映射为 Arco 官方 Less 变量。 */
export function createArcoLessVariables(theme: ThemeRecipe): ArcoLessVariables {
  const { colors, components, density, elevation, shape, typography } = theme;
  const variables: ArcoLessVariables = {
    '@font-family': typography.fontFamily,
    '@code-family': typography.monoFontFamily,
    '@font-size-body': `${typography.baseFontSize}px`,
    '@font-size-body-1': `${Math.max(12, typography.baseFontSize - 2)}px`,
    '@font-size-body-2': `${Math.max(12, typography.baseFontSize - 1)}px`,
    '@font-size-body-3': `${typography.baseFontSize}px`,
    '@line-height-base': `${typography.lineHeight}`,
    '@border-radius-small': `${shape.radiusSmall}px`,
    '@border-radius-medium': `${shape.radiusMedium}px`,
    '@border-radius-large': `${shape.radiusLarge}px`,
    '@border-1': `${shape.borderWidth}px`,
    '@size-mini': `${density.controlHeightMini}px`,
    '@size-small': `${density.controlHeightSmall}px`,
    '@size-default': `${density.controlHeightMedium}px`,
    '@size-large': `${density.controlHeightLarge}px`,
    '@shadow1-down': elevation.low,
    '@shadow2-down': elevation.medium,
    '@shadow3-down': elevation.high,
    '@color-bg-1': colors.canvas,
    '@color-bg-2': colors.surface,
    '@color-bg-3': colors.surfaceRaised,
    '@color-bg-4': colors.surfaceMuted,
    '@color-bg-5': colors.surfaceRaised,
    '@color-bg-popup': colors.surfaceRaised,
    '@color-text-1': colors.textPrimary,
    '@color-text-2': colors.textSecondary,
    '@color-text-3': colors.textMuted,
    '@color-text-4': withAlpha(colors.textMuted, 0.58),
    '@color-fill-1': withAlpha(colors.textPrimary, 0.035),
    '@color-fill-2': withAlpha(colors.textPrimary, 0.065),
    '@color-fill-3': withAlpha(colors.textPrimary, 0.1),
    '@color-fill-4': withAlpha(colors.textPrimary, 0.16),
    '@color-border-1': colors.border,
    '@color-border-2': colors.border,
    '@color-border-3': colors.borderStrong,
    '@color-border-4': colors.borderStrong,
    '@color-menu-light-bg': colors.surface,
    '@color-menu-dark-bg': colors.surface,
    '@color-tooltip-bg': colors.textPrimary,
    '@dark-color-bg-1': colors.canvas,
    '@dark-color-bg-2': colors.surface,
    '@dark-color-bg-3': colors.surfaceRaised,
    '@dark-color-bg-4': colors.surfaceMuted,
    '@dark-color-bg-5': colors.surfaceRaised,
    '@dark-color-text-1': colors.textPrimary,
    '@dark-color-text-2': colors.textSecondary,
    '@dark-color-text-3': colors.textMuted,
    '@dark-color-text-4': withAlpha(colors.textMuted, 0.58),
    '@dark-color-fill-1': withAlpha(colors.textPrimary, 0.04),
    '@dark-color-fill-2': withAlpha(colors.textPrimary, 0.08),
    '@dark-color-fill-3': withAlpha(colors.textPrimary, 0.12),
    '@dark-color-fill-4': withAlpha(colors.textPrimary, 0.18),
    '@dark-color-border': colors.border,
    '@dark-color-tooltip-bg': colors.surfaceRaised,
    '@btn-font-weight': `${typography.strongWeight}`,
    '@btn-border-width': `${shape.borderWidth}px`,
    '@btn-border-radius': `${components.buttonRadius}px`,
    '@btn-size-mini-radius': `${components.buttonRadius}px`,
    '@btn-size-small-radius': `${components.buttonRadius}px`,
    '@btn-size-default-radius': `${components.buttonRadius}px`,
    '@btn-size-large-radius': `${components.buttonRadius}px`,
    '@btn-size-mini-height': `${density.controlHeightMini}px`,
    '@btn-size-small-height': `${density.controlHeightSmall}px`,
    '@btn-size-default-height': `${density.controlHeightMedium}px`,
    '@btn-size-large-height': `${density.controlHeightLarge}px`,
    '@btn-primary-color-bg': colors.primary,
    '@btn-primary-color-bg_hover': colors.primaryHover,
    '@btn-primary-color-bg_active': colors.primaryPressed,
    '@btn-primary-color-text': colors.onPrimary,
    '@btn-primary-color-text_hover': chooseReadableColor(
      colors.primaryHover,
      colors.onPrimary,
      [colors.textPrimary],
    ),
    '@btn-primary-color-text_active': chooseReadableColor(
      colors.primaryPressed,
      colors.onPrimary,
      [colors.textPrimary],
    ),
    '@input-border-radius': `${components.inputRadius}px`,
    '@input-size-mini-height': `${density.controlHeightMini}px`,
    '@input-size-small-height': `${density.controlHeightSmall}px`,
    '@input-size-default-height': `${density.controlHeightMedium}px`,
    '@input-size-large-height': `${density.controlHeightLarge}px`,
    '@input-border-width': `${shape.borderWidth}px`,
    '@input-color-border': colors.border,
    '@input-color-border_hover': colors.borderStrong,
    '@input-color-border_focus': colors.focus,
    '@card-border-radius': `${components.cardRadius}px`,
    '@card-border-radius-no-border': `${components.cardRadius}px`,
    '@select-popup-border-radius': `${components.popupRadius}px`,
    '@select-popup-box-shadow': elevation.medium,
    '@modal-border-radius': `${components.popupRadius}px`,
    '@menu-border-radius': `${components.popupRadius}px`,
    '@menu-pop-button-box-shadow': elevation.medium,
    '@popup-box-shadow-base': elevation.medium,
  };

  addScale(variables, 'primary', colors.primary, theme.appearance);
  addScale(variables, 'link', colors.info, theme.appearance);
  addScale(variables, 'success', colors.success, theme.appearance);
  addScale(variables, 'warning', colors.warning, theme.appearance);
  addScale(variables, 'danger', colors.error, theme.appearance);
  addStatusButtonTextVariables(variables, 'success', colors.success, theme);
  addStatusButtonTextVariables(variables, 'warning', colors.warning, theme);
  addStatusButtonTextVariables(variables, 'danger', colors.error, theme);
  return variables;
}

/** 生成人工审阅用的 Arco Less 变量文件。 */
export function createArcoVariablesLess(theme: ThemeRecipe): string {
  return Object.entries(createArcoLessVariables(theme))
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([name, value]) => `${name}: ${value};`)
    .join('\n')
    .concat('\n');
}
