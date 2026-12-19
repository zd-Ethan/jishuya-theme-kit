import type { ThemeCategoryId } from './types';

/** 适配器与浏览器实际加载的资源键。 */
export const ADAPTER_ASSETS = {
  arco: 'arco',
  naive: 'naiveJson',
  vxe: 'vxe',
  semantic: 'semantic',
} as const;

export type ThemeAdapter = keyof typeof ADAPTER_ASSETS;

/** 业务项目可按分类与独立主题 ID 组合选择资源。 */
export type ThemeKitThemeSelection = 'all' | readonly string[];

/** 业务项目的主题资源同步配置。 */
export interface ThemeKitConfig {
  /** 省略时单库版只同步本库，完整版保留旧版全部资源。 */
  adapters?: readonly ThemeAdapter[];
  /** 指定主题 ID 或同步全部主题。'all' 不能与 categories、include 一起使用。 */
  themes?: ThemeKitThemeSelection;
  /** 匹配任意一个外观或风格标签，按包内目录顺序输出。 */
  categories?: readonly ThemeCategoryId[];
  /** 按主题 ID 补充选择，与分类和 themes 数组合并去重。 */
  include?: readonly string[];
  outputDir?: string;
  publicBaseUrl?: string;
}

/**
 * 定义业务项目的 Theme Kit 配置并保留完整类型提示。
 * @param config 主题分类、独立主题、输出目录和公开访问路径。
 */
export function defineThemeKitConfig(config: ThemeKitConfig): ThemeKitConfig {
  return config;
}
