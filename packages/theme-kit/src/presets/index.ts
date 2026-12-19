import { clipThemes } from './clip';
import { inspiredThemes } from './inspired';
import { stringersThemes } from './stringers';
import type { ThemeCatalogItem, ThemeRecipe } from '../types';

export const allThemes: ThemeRecipe[] = [...clipThemes, ...inspiredThemes, ...stringersThemes];

export const themeCatalog: ThemeCatalogItem[] = allThemes.map((theme) => ({
  id: theme.id,
  name: theme.name,
  shortName: theme.shortName,
  description: theme.description,
  source: theme.source,
  appearance: theme.appearance,
  archetype: theme.archetype,
  tags: theme.tags,
  swatches: theme.swatches,
}));

// 保留第一阶段导出名，避免已接入项目在升级时立即中断。
export const phaseOneThemes = allThemes;
export const phaseOneThemeCatalog = themeCatalog;

const THEME_MAP = new Map(allThemes.map((theme) => [theme.id, theme]));

/** 按主题 ID 读取完整 Recipe。 */
export function getThemeRecipe(themeId: string): ThemeRecipe | undefined {
  return THEME_MAP.get(themeId);
}
