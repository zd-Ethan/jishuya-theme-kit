interface RgbColor {
  red: number;
  green: number;
  blue: number;
}

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

/** 将六位十六进制颜色转换为 RGB。 */
export function hexToRgb(color: string): RgbColor {
  const normalized = color.trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(normalized)) {
    throw new Error(`仅支持六位十六进制颜色：${color}`);
  }

  return {
    red: Number.parseInt(normalized.slice(0, 2), 16),
    green: Number.parseInt(normalized.slice(2, 4), 16),
    blue: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

/** 将 RGB 转换为六位十六进制颜色。 */
export function rgbToHex(color: RgbColor): string {
  const channels = [color.red, color.green, color.blue].map((channel) =>
    clampChannel(channel).toString(16).padStart(2, '0'),
  );
  return `#${channels.join('')}`;
}

/** 按权重混合两种颜色，weight 为第二种颜色所占比例。 */
export function mixColors(first: string, second: string, weight: number): string {
  const ratio = Math.max(0, Math.min(1, weight));
  const firstRgb = hexToRgb(first);
  const secondRgb = hexToRgb(second);

  return rgbToHex({
    red: firstRgb.red + (secondRgb.red - firstRgb.red) * ratio,
    green: firstRgb.green + (secondRgb.green - firstRgb.green) * ratio,
    blue: firstRgb.blue + (secondRgb.blue - firstRgb.blue) * ratio,
  });
}

/** 输出可供 CSS 变量使用的 RGB 通道字符串。 */
export function toRgbChannels(color: string): string {
  const { red, green, blue } = hexToRgb(color);
  return `${red}, ${green}, ${blue}`;
}

/** 输出十六进制颜色对应的透明色。 */
export function withAlpha(color: string, alpha: number): string {
  const { red, green, blue } = hexToRgb(color);
  return `rgba(${red}, ${green}, ${blue}, ${Math.max(0, Math.min(1, alpha))})`;
}

/** 生成适用于组件交互状态的十级颜色阶。 */
export function createColorScale(color: string, appearance: 'light' | 'dark'): string[] {
  const lightWeights = [0.94, 0.88, 0.78, 0.64, 0.4, 0, 0.12, 0.24, 0.36, 0.48];
  const darkWeights = [0.78, 0.68, 0.56, 0.42, 0.24, 0, 0.12, 0.24, 0.36, 0.48];
  const background = appearance === 'dark' ? '#ffffff' : '#ffffff';
  const deep = appearance === 'dark' ? '#000000' : '#000000';
  const weights = appearance === 'dark' ? darkWeights : lightWeights;

  return weights.map((weight, index) =>
    index < 5 ? mixColors(color, background, weight) : mixColors(color, deep, weight),
  );
}

function linearizeChannel(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** 计算两个不透明颜色的 WCAG 对比度。 */
export function contrastRatio(foreground: string, background: string): number {
  const foregroundRgb = hexToRgb(foreground);
  const backgroundRgb = hexToRgb(background);
  const luminance = (color: RgbColor) =>
    0.2126 * linearizeChannel(color.red) +
    0.7152 * linearizeChannel(color.green) +
    0.0722 * linearizeChannel(color.blue);
  const foregroundLuminance = luminance(foregroundRgb);
  const backgroundLuminance = luminance(backgroundRgb);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * 为指定背景选择满足正文可读性的颜色。
 * @param background 实际承载文字的背景色。
 * @param preferred 优先保留的主题文字色。
 * @param alternatives 按顺序尝试的候选文字色。
 */
export function chooseReadableColor(
  background: string,
  preferred: string,
  alternatives: readonly string[] = [],
): string {
  const readableColor = [preferred, ...alternatives].find(
    (candidate) => contrastRatio(candidate, background) >= 4.5,
  );
  if (readableColor) return readableColor;

  return contrastRatio('#000000', background) >= contrastRatio('#ffffff', background)
    ? '#000000'
    : '#ffffff';
}

/** 保留可读的原色，否则逐步向黑白混色，兼顾同一文字所在的多个相近底色。 */
export function readableTextColor(preferred: string, ...backgrounds: string[]): string {
  const minimumContrast = (color: string) =>
    Math.min(...backgrounds.map((background) => contrastRatio(color, background)));
  if (minimumContrast(preferred) >= 4.5) return preferred;

  const target = minimumContrast('#000000') > minimumContrast('#ffffff') ? '#000000' : '#ffffff';
  let low = 0;
  let high = 100;
  while (high - low > 1) {
    const step = Math.floor((low + high) / 2);
    if (minimumContrast(mixColors(preferred, target, step / 100)) >= 4.5) high = step;
    else low = step;
  }
  return mixColors(preferred, target, high / 100);
}
