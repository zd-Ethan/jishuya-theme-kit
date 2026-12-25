import type { GlobalThemeOverrides } from 'naive-ui';

import { chooseReadableColor, mixColors, readableTextColor, withAlpha } from '../color';
import type { ThemeRecipe } from '../types';

export interface NaiveTokenReport {
  appearance: ThemeRecipe['appearance'];
  commonTokenCount: number;
  componentTokenCount: number;
  components: string[];
  overrides: GlobalThemeOverrides;
}

/** 标签的两种描边状态共用文字色，按 Naive 的着色比例预混合后一起校验。 */
function createTagColors({ colors, appearance }: ThemeRecipe): GlobalThemeOverrides['Tag'] {
  const tag: NonNullable<GlobalThemeOverrides['Tag']> = {
    color: colors.surfaceMuted,
    colorBordered: colors.surfaceMuted,
    textColor: readableTextColor(colors.textSecondary, colors.surfaceMuted),
  };
  const variants = [
    ['Primary', colors.primary, 0.12, 0.1],
    ['Info', colors.info, 0.12, 0.1],
    ['Success', colors.success, 0.12, 0.1],
    ['Warning', colors.warning, 0.15, 0.12],
    ['Error', colors.error, 0.1, 0.08],
  ] as const;
  for (const [type, accent, alpha, borderedAlpha] of variants) {
    const background = mixColors(colors.canvas, accent, appearance === 'dark' ? 0.16 : alpha);
    const bordered = appearance === 'dark'
      ? colors.canvas
      : mixColors(colors.canvas, accent, borderedAlpha);
    tag[`color${type}`] = background;
    tag[`colorBordered${type}`] = bordered;
    tag[`textColor${type}`] = readableTextColor(accent, background, bordered);
  }
  return tag;
}

/** 浅色告警使用白色基底，深色告警按页面底色合成，避免宿主叠色改变对比度。 */
function createAlertColors({ colors, appearance }: ThemeRecipe): GlobalThemeOverrides['Alert'] {
  const isDark = appearance === 'dark';
  const alert: NonNullable<GlobalThemeOverrides['Alert']> = {};
  const variants = [
    ['', isDark ? colors.surface : colors.surfaceMuted],
    ['Info', colors.info],
    ['Success', colors.success],
    ['Warning', colors.warning],
    ['Error', colors.error],
  ] as const;
  for (const [type, color] of variants) {
    const background = type
      ? mixColors(isDark ? colors.canvas : '#ffffff', color, isDark ? 0.25 : 0.08)
      : color;
    alert[`color${type}`] = background;
    alert[`titleTextColor${type}`] = readableTextColor(colors.textPrimary, background);
    alert[`contentTextColor${type}`] = readableTextColor(colors.textSecondary, background);
  }
  return alert;
}

/** 将 Theme Recipe 映射为 Naive UI GlobalThemeOverrides。 */
export function createNaiveThemeOverrides(theme: ThemeRecipe): GlobalThemeOverrides {
  const { colors, components, density, elevation, shape, typography } = theme;
  const border = `${shape.borderWidth}px solid ${colors.border}`;
  const borderHover = `${shape.borderWidth}px solid ${colors.borderStrong}`;
  const borderFocus = `${shape.borderWidth}px solid ${colors.focus}`;
  const feedbackBackgrounds = [colors.canvas, colors.surface, colors.surfaceRaised];
  const menuActiveText = readableTextColor(colors.primary, colors.primarySoft);
  // 横向菜单不绘制选中底色，纵向父项在子项选中时也仍使用菜单底色。
  const menuAccentText = readableTextColor(colors.primary, colors.surface);
  const segmentTextColor = chooseReadableColor(colors.surfaceMuted, colors.textSecondary, [
    colors.textPrimary,
  ]);
  const segmentActiveTextColor = chooseReadableColor(colors.surface, colors.textPrimary, [
    colors.textSecondary,
    colors.primary,
  ]);

  return {
    common: {
      fontFamily: typography.fontFamily,
      fontFamilyMono: typography.monoFontFamily,
      fontWeight: `${typography.regularWeight}`,
      fontWeightStrong: `${typography.strongWeight}`,
      fontSize: `${typography.baseFontSize}px`,
      fontSizeMedium: `${typography.baseFontSize}px`,
      lineHeight: `${typography.lineHeight}`,
      borderRadius: `${shape.radiusMedium}px`,
      borderRadiusSmall: `${shape.radiusSmall}px`,
      heightMini: `${density.controlHeightMini}px`,
      heightTiny: `${density.controlHeightMini}px`,
      heightSmall: `${density.controlHeightSmall}px`,
      heightMedium: `${density.controlHeightMedium}px`,
      heightLarge: `${density.controlHeightLarge}px`,
      heightHuge: `${Math.min(44, density.controlHeightLarge + 4)}px`,
      baseColor: theme.appearance === 'dark' ? '#000000' : '#ffffff',
      textColorBase: theme.appearance === 'dark' ? '#ffffff' : '#000000',
      primaryColor: colors.primary,
      primaryColorHover: colors.primaryHover,
      primaryColorPressed: colors.primaryPressed,
      primaryColorSuppl: colors.primaryHover,
      infoColor: colors.info,
      infoColorHover: colors.info,
      infoColorPressed: colors.info,
      infoColorSuppl: colors.info,
      successColor: colors.success,
      successColorHover: colors.success,
      successColorPressed: colors.success,
      successColorSuppl: colors.success,
      warningColor: colors.warning,
      warningColorHover: colors.warning,
      warningColorPressed: colors.warning,
      warningColorSuppl: colors.warning,
      errorColor: colors.error,
      errorColorHover: colors.error,
      errorColorPressed: colors.error,
      errorColorSuppl: colors.error,
      textColor1: colors.textPrimary,
      textColor2: colors.textSecondary,
      textColor3: colors.textMuted,
      textColorDisabled: withAlpha(colors.textMuted, 0.68),
      placeholderColor: colors.textMuted,
      placeholderColorDisabled: withAlpha(colors.textMuted, 0.62),
      iconColor: colors.textMuted,
      iconColorHover: colors.textSecondary,
      iconColorPressed: colors.textPrimary,
      iconColorDisabled: withAlpha(colors.textMuted, 0.62),
      dividerColor: colors.border,
      borderColor: colors.borderStrong,
      popoverColor: colors.surfaceRaised,
      tableColor: colors.surface,
      cardColor: colors.surface,
      modalColor: colors.surfaceRaised,
      bodyColor: colors.canvas,
      tagColor: colors.surfaceMuted,
      avatarColor: colors.surfaceMuted,
      invertedColor: theme.appearance === 'dark' ? '#000000' : colors.textPrimary,
      inputColor: colors.surface,
      codeColor: colors.surfaceMuted,
      tabColor: colors.surfaceMuted,
      actionColor: colors.surfaceMuted,
      tableHeaderColor: colors.surfaceMuted,
      hoverColor: withAlpha(colors.textPrimary, theme.appearance === 'dark' ? 0.08 : 0.05),
      tableColorHover: withAlpha(colors.primary, theme.appearance === 'dark' ? 0.14 : 0.06),
      tableColorStriped: withAlpha(colors.textPrimary, theme.appearance === 'dark' ? 0.04 : 0.025),
      pressedColor: withAlpha(colors.textPrimary, theme.appearance === 'dark' ? 0.12 : 0.08),
      inputColorDisabled: colors.surfaceMuted,
      buttonColor2: colors.surfaceMuted,
      buttonColor2Hover: withAlpha(colors.textPrimary, theme.appearance === 'dark' ? 0.12 : 0.08),
      buttonColor2Pressed: withAlpha(colors.textPrimary, theme.appearance === 'dark' ? 0.16 : 0.12),
      boxShadow1: elevation.low,
      boxShadow2: elevation.medium,
      boxShadow3: elevation.high,
    },
    Button: {
      borderRadiusTiny: `${components.buttonRadius}px`,
      borderRadiusSmall: `${components.buttonRadius}px`,
      borderRadiusMedium: `${components.buttonRadius}px`,
      borderRadiusLarge: `${components.buttonRadius}px`,
      heightTiny: `${density.controlHeightMini}px`,
      heightSmall: `${density.controlHeightSmall}px`,
      heightMedium: `${density.controlHeightMedium}px`,
      heightLarge: `${density.controlHeightLarge}px`,
      colorPrimary: colors.primary,
      colorHoverPrimary: colors.primaryHover,
      colorPressedPrimary: colors.primaryPressed,
      colorFocusPrimary: colors.primaryHover,
      textColorPrimary: colors.onPrimary,
      textColorHoverPrimary: chooseReadableColor(colors.primaryHover, colors.onPrimary, [
        colors.textPrimary,
      ]),
      textColorPressedPrimary: chooseReadableColor(colors.primaryPressed, colors.onPrimary, [
        colors.textPrimary,
      ]),
      textColorFocusPrimary: chooseReadableColor(colors.primaryHover, colors.onPrimary, [
        colors.textPrimary,
      ]),
      textColorInfo: chooseReadableColor(colors.info, colors.onPrimary, [colors.textPrimary]),
      textColorHoverInfo: chooseReadableColor(colors.info, colors.onPrimary, [colors.textPrimary]),
      textColorPressedInfo: chooseReadableColor(colors.info, colors.onPrimary, [colors.textPrimary]),
      textColorFocusInfo: chooseReadableColor(colors.info, colors.onPrimary, [colors.textPrimary]),
      textColorSuccess: chooseReadableColor(colors.success, colors.onPrimary, [colors.textPrimary]),
      textColorHoverSuccess: chooseReadableColor(colors.success, colors.onPrimary, [
        colors.textPrimary,
      ]),
      textColorPressedSuccess: chooseReadableColor(colors.success, colors.onPrimary, [
        colors.textPrimary,
      ]),
      textColorFocusSuccess: chooseReadableColor(colors.success, colors.onPrimary, [
        colors.textPrimary,
      ]),
      textColorWarning: chooseReadableColor(colors.warning, colors.onPrimary, [colors.textPrimary]),
      textColorHoverWarning: chooseReadableColor(colors.warning, colors.onPrimary, [
        colors.textPrimary,
      ]),
      textColorPressedWarning: chooseReadableColor(colors.warning, colors.onPrimary, [
        colors.textPrimary,
      ]),
      textColorFocusWarning: chooseReadableColor(colors.warning, colors.onPrimary, [
        colors.textPrimary,
      ]),
      textColorError: chooseReadableColor(colors.error, colors.onPrimary, [colors.textPrimary]),
      textColorHoverError: chooseReadableColor(colors.error, colors.onPrimary, [colors.textPrimary]),
      textColorPressedError: chooseReadableColor(colors.error, colors.onPrimary, [colors.textPrimary]),
      textColorFocusError: chooseReadableColor(colors.error, colors.onPrimary, [colors.textPrimary]),
      fontWeight: `${typography.strongWeight}`,
      fontWeightStrong: `${typography.strongWeight}`,
    },
    Tag: createTagColors(theme),
    Alert: createAlertColors(theme),
    Form: {
      feedbackTextColorError: readableTextColor(colors.error, ...feedbackBackgrounds),
      feedbackTextColorWarning: readableTextColor(colors.warning, ...feedbackBackgrounds),
    },
    Input: {
      borderRadius: `${components.inputRadius}px`,
      heightTiny: `${density.controlHeightMini}px`,
      heightSmall: `${density.controlHeightSmall}px`,
      heightMedium: `${density.controlHeightMedium}px`,
      heightLarge: `${density.controlHeightLarge}px`,
      color: colors.surface,
      colorFocus: colors.surface,
      colorDisabled: colors.surfaceMuted,
      border,
      borderHover,
      borderFocus,
      boxShadowFocus: `0 0 0 2px ${withAlpha(colors.focus, 0.22)}`,
      textColor: colors.textPrimary,
      placeholderColor: colors.textMuted,
    },
    Card: {
      color: colors.surface,
      colorModal: colors.surfaceRaised,
      colorPopover: colors.surfaceRaised,
      textColor: colors.textPrimary,
      titleTextColor: colors.textPrimary,
      borderColor: colors.border,
      actionColor: colors.surfaceMuted,
      borderRadius: `${components.cardRadius}px`,
      boxShadow: elevation.low,
    },
    Popover: {
      color: colors.surfaceRaised,
      textColor: colors.textPrimary,
      dividerColor: colors.border,
      borderRadius: `${components.popupRadius}px`,
      boxShadow: elevation.medium,
    },
    Menu: {
      color: colors.surface,
      borderRadius: `${components.popupRadius}px`,
      itemColorHover: colors.surfaceMuted,
      itemColorActive: colors.primarySoft,
      itemColorActiveHover: colors.primarySoft,
      itemTextColor: colors.textSecondary,
      itemTextColorHover: readableTextColor(colors.textPrimary, colors.surfaceMuted),
      itemTextColorActive: menuActiveText,
      itemTextColorActiveHover: menuActiveText,
      itemTextColorChildActive: menuAccentText,
      itemTextColorChildActiveHover: readableTextColor(colors.primary, colors.surfaceMuted),
      itemTextColorHoverHorizontal: readableTextColor(colors.primaryHover, colors.surface),
      itemTextColorActiveHorizontal: menuAccentText,
      itemTextColorActiveHoverHorizontal: menuAccentText,
      itemTextColorChildActiveHorizontal: menuAccentText,
      itemTextColorChildActiveHoverHorizontal: menuAccentText,
      itemIconColor: colors.textMuted,
      itemIconColorHover: colors.textPrimary,
      itemIconColorActive: colors.primary,
      dividerColor: colors.border,
    },
    Tabs: {
      colorSegment: colors.surfaceMuted,
      tabColor: colors.surface,
      tabColorSegment: colors.surface,
      tabBorderColor: colors.border,
      tabBorderRadius: `${components.buttonRadius}px`,
      tabTextColorSegment: segmentTextColor,
      tabTextColorHoverSegment: segmentTextColor,
      tabTextColorActiveSegment: segmentActiveTextColor,
      tabTextColorDisabledSegment: segmentTextColor,
      tabTextColorLine: colors.textSecondary,
      tabTextColorHoverLine: colors.textPrimary,
      tabTextColorActiveLine: colors.primary,
      barColor: colors.primary,
      paneTextColor: colors.textPrimary,
    },
  };
}

/** 生成 Naive UI 覆盖范围审计报告。 */
export function createNaiveTokenReport(theme: ThemeRecipe): NaiveTokenReport {
  const overrides = createNaiveThemeOverrides(theme);
  const components = Object.keys(overrides).filter((name) => name !== 'common');
  const componentTokenCount = components.reduce(
    (count, name) => count + Object.keys(overrides[name as keyof GlobalThemeOverrides] ?? {}).length,
    0,
  );
  return {
    appearance: theme.appearance,
    commonTokenCount: Object.keys(overrides.common ?? {}).length,
    componentTokenCount,
    components,
    overrides,
  };
}
