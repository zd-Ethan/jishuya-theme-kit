/** 业务项目可启用全部主题，或明确列出需要同步的主题 ID。 */
export type ThemeKitThemeSelection = 'all' | readonly string[];

/** 业务项目的主题资源同步配置。 */
export interface ThemeKitConfig {
  themes: ThemeKitThemeSelection;
  outputDir?: string;
  publicBaseUrl?: string;
}

/**
 * 定义业务项目的 Theme Kit 配置并保留完整类型提示。
 * @param config 主题选择、输出目录和公开访问路径。
 */
export function defineThemeKitConfig(config: ThemeKitConfig): ThemeKitConfig {
  return config;
}
