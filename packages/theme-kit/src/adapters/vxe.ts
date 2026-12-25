import { chooseReadableColor, contrastRatio, mixColors, withAlpha } from '../color';
import type { ThemeRecipe } from '../types';

export type VxeColorVariables = Record<string, string>;

const STATUS_COLORS = {
  success: 'success', info: 'info', warning: 'warning', danger: 'error', error: 'error',
} as const;

/** VXETable 允许输出的颜色变量集合，不包含任何尺寸或形状变量。 */
export const VXE_COLOR_VARIABLE_ALLOWLIST = new Set([
  '--vxe-ui-font-color',
  '--vxe-ui-font-secondary-color',
  '--vxe-ui-font-placeholder-color',
  '--vxe-ui-font-disabled-color',
  '--vxe-ui-font-primary-color',
  '--vxe-ui-font-primary-lighten-color',
  '--vxe-ui-font-primary-darken-color',
  '--vxe-ui-font-primary-tinge-color',
  ...Object.keys(STATUS_COLORS).flatMap((status) => [
    `--vxe-ui-status-${status}-color`,
    `--vxe-ui-status-${status}-lighten-color`,
    `--vxe-ui-status-${status}-darken-color`,
  ]),
  '--vxe-ui-base-popup-border-color',
  '--vxe-ui-base-active-background-color',
  '--vxe-ui-base-hover-background-color',
  '--vxe-ui-layout-background-color',
  '--vxe-ui-input-border-color',
  '--vxe-ui-input-placeholder-color',
  '--vxe-ui-input-disabled-background-color',
  '--vxe-ui-modal-header-background-color',
  '--vxe-ui-tabs-card-header-background-color',
  '--vxe-ui-select-option-hover-background-color',
  '--vxe-ui-loading-background-color',
  '--vxe-ui-table-border-color',
  '--vxe-ui-table-header-background-color',
  '--vxe-ui-table-header-font-color',
  '--vxe-ui-table-footer-background-color',
  '--vxe-ui-table-footer-font-color',
  '--vxe-ui-table-row-current-background-color',
  '--vxe-ui-table-row-hover-background-color',
  '--vxe-ui-table-row-striped-background-color',
  '--vxe-ui-table-column-current-background-color',
  '--vxe-ui-table-column-hover-background-color',
  '--vxe-ui-table-cell-placeholder-color',
  '--vxe-ui-table-cell-dirty-insert-color',
  '--vxe-ui-table-cell-dirty-update-color',
  '--vxe-ui-table-validate-error-color',
  '--vxe-ui-table-validate-error-cell-background-color',
]);

/** 为表格正文生成保留层次且满足可读性的斑马纹背景。 */
function createReadableStripedBackground(theme: ThemeRecipe): string {
  const { colors } = theme;
  for (let step = 10; step >= 0; step -= 1) {
    const background = mixColors(colors.surface, colors.surfaceMuted, step / 20);
    if (contrastRatio(colors.textPrimary, background) >= 4.5) return background;
  }
  return colors.surface;
}

/** 将 Theme Recipe 映射为 VXE 颜色变量。 */
export function createVxeColorVariables(theme: ThemeRecipe): VxeColorVariables {
  const { colors } = theme;
  const active = withAlpha(colors.primary, theme.appearance === 'dark' ? 0.2 : 0.11);
  const hover = withAlpha(colors.primary, theme.appearance === 'dark' ? 0.13 : 0.07);
  const tableSectionTextColor = chooseReadableColor(
    colors.surfaceMuted,
    colors.textSecondary,
    [colors.textPrimary],
  );
  const stripedBackground = createReadableStripedBackground(theme);
  const statusColors: VxeColorVariables = {};
  for (const [status, key] of Object.entries(STATUS_COLORS)) {
    const prefix = `--vxe-ui-status-${status}`;
    statusColors[`${prefix}-color`] = colors[key];
    statusColors[`${prefix}-lighten-color`] = mixColors(colors[key], '#ffffff', 0.15);
    statusColors[`${prefix}-darken-color`] = mixColors(colors[key], '#000000', 0.12);
  }

  return {
    '--vxe-ui-font-color': colors.textPrimary,
    '--vxe-ui-font-secondary-color': colors.textSecondary,
    '--vxe-ui-font-placeholder-color': colors.textMuted,
    '--vxe-ui-font-disabled-color': withAlpha(colors.textMuted, 0.64),
    '--vxe-ui-font-primary-color': colors.primary,
    '--vxe-ui-font-primary-lighten-color': colors.primaryHover,
    '--vxe-ui-font-primary-darken-color': colors.primaryPressed,
    '--vxe-ui-font-primary-tinge-color': colors.primarySoft,
    ...statusColors,
    '--vxe-ui-base-popup-border-color': colors.borderStrong,
    '--vxe-ui-base-active-background-color': active,
    '--vxe-ui-base-hover-background-color': hover,
    '--vxe-ui-layout-background-color': colors.surface,
    '--vxe-ui-input-border-color': colors.borderStrong,
    '--vxe-ui-input-placeholder-color': colors.textMuted,
    '--vxe-ui-input-disabled-background-color': colors.surfaceMuted,
    '--vxe-ui-modal-header-background-color': colors.surfaceMuted,
    '--vxe-ui-tabs-card-header-background-color': colors.surfaceMuted,
    '--vxe-ui-select-option-hover-background-color': hover,
    '--vxe-ui-loading-background-color': withAlpha(colors.canvas, 0.7),
    '--vxe-ui-table-border-color': colors.border,
    '--vxe-ui-table-header-background-color': colors.surfaceMuted,
    '--vxe-ui-table-header-font-color': tableSectionTextColor,
    '--vxe-ui-table-footer-background-color': colors.surfaceMuted,
    '--vxe-ui-table-footer-font-color': tableSectionTextColor,
    '--vxe-ui-table-row-current-background-color': active,
    '--vxe-ui-table-row-hover-background-color': hover,
    '--vxe-ui-table-row-striped-background-color': stripedBackground,
    '--vxe-ui-table-column-current-background-color': active,
    '--vxe-ui-table-column-hover-background-color': hover,
    '--vxe-ui-table-cell-placeholder-color': colors.textMuted,
    '--vxe-ui-table-cell-dirty-insert-color': colors.success,
    '--vxe-ui-table-cell-dirty-update-color': colors.warning,
    '--vxe-ui-table-validate-error-color': colors.error,
    '--vxe-ui-table-validate-error-cell-background-color': withAlpha(colors.error, 0.12),
  };
}

/** VXE 实色按钮固定白字，没有对应的文字变量。只修正启用状态的文字色。 */
export function createVxeColorsCss(theme: ThemeRecipe): string {
  const selector = `[data-vxe-ui-theme='${theme.appearance}']`;
  const variables = createVxeColorVariables(theme);
  const declarations = Object.entries(variables)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join('\n');
  // 根节点的主题变量要优先于懒加载的 VXE 默认色，局部主题容器仍沿用原选择器。
  const rules = [`:root${selector},\n${selector} {\n${declarations}\n}`];
  for (const status of ['primary', ...Object.keys(STATUS_COLORS)]) {
    const prefix = status === 'primary' ? '--vxe-ui-font-primary' : `--vxe-ui-status-${status}`;
    const button = `.vxe-button.type--button.theme--${status}:not(.is--disabled)`;
    for (const [state, suffix] of [['', ''], [':hover', '-lighten'], [':active', '-darken']] as const) {
      const background = variables[`${prefix}${suffix}-color`]!;
      const text = chooseReadableColor(background, '#ffffff', [theme.colors.textPrimary]);
      // 下拉框展开后，即便指针已移入菜单，触发按钮仍显示悬停底色。
      if (state === ':hover') rules.push(`${selector} .vxe-button--dropdown.is--active > ${button},`);
      rules.push(`${selector} ${button}${state} { color: ${text}; }`);
    }
  }
  return rules.join('\n') + '\n';
}
