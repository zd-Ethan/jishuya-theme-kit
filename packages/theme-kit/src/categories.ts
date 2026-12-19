import type { ThemeAppearance, ThemeCategoryId, ThemeTagId } from './types';

/** Studio 与业务项目共享的主题分类名称。 */
export const THEME_CATEGORIES: Array<{ id: ThemeCategoryId; label: string }> = [
  { id: 'light', label: '浅色' },
  { id: 'dark', label: '深色' },
  { id: 'featured', label: '精选' },
  { id: 'minimal-modern', label: '极简现代' },
  { id: 'editorial-print', label: '编辑排版' },
  { id: 'dark-instrument', label: '暗色仪器' },
  { id: 'playful-illustrated', label: '趣味插画' },
  { id: 'retro-tactile', label: '复古触感' },
  { id: 'bold-graphic', label: '大胆图形' },
  { id: 'hero-metric', label: '数据主视觉' },
  { id: 'editorial-list', label: '编辑列表' },
  { id: 'visual-grid', label: '图像网格' },
  { id: 'tactile-tool', label: '工具仪表' },
  { id: 'atmosphere-media', label: '氛围媒体' },
  { id: 'timeline-tracker', label: '时间线' },
  { id: 'playful-guide', label: '趣味引导' },
  { id: 'data-console', label: '数据控制台' },
  { id: 'luxurious', label: '奢华' },
  { id: 'technical', label: '技术感' },
  { id: 'calm', label: '宁静' },
  { id: 'warm', label: '温暖' },
  { id: 'crisp', label: '清爽' },
  { id: 'nostalgic', label: '怀旧' },
  { id: 'tactile', label: '触感' },
  { id: 'paper', label: '纸感' },
  { id: 'glass', label: '玻璃质感' },
  { id: 'flat', label: '扁平' },
  { id: 'illustrated', label: '插画' },
  { id: 'photo-poster', label: '影像海报' },
  { id: 'neon', label: '霓虹' },
  { id: 'condensed', label: '窄体字' },
  { id: 'mono', label: '等宽字' },
  { id: 'serif', label: '衬线字' },
  { id: 'rounded', label: '圆润字形' },
  { id: 'editorial', label: '杂志风' },
  { id: 'bold', label: '粗犷' },
  { id: 'playful', label: '趣味' },
  { id: 'sans', label: '无衬线' },
  { id: 'display', label: '展示字体' },
  { id: 'neon-glow', label: '霓虹光效' },
];

const CATEGORY_IDS = new Set<string>(THEME_CATEGORIES.map(({ id }) => id));

/** 将外观和主题标签合并为可用于筛选与同步的分类集合。 */
export function getThemeCategories(appearance: ThemeAppearance, tags: readonly ThemeTagId[]): ThemeCategoryId[] {
  return [appearance, ...tags];
}

/** 读取可展示的主题分类名称。 */
export function getThemeCategoryLabel(categoryId: ThemeCategoryId): string {
  return THEME_CATEGORIES.find(({ id }) => id === categoryId)?.label ?? categoryId;
}

/** 校验配置中的分类 ID。 */
export function isThemeCategoryId(value: string): value is ThemeCategoryId {
  return CATEGORY_IDS.has(value);
}

/** 校验用户标签 ID，不包含由外观自动生成的分类。 */
export function isThemeTagId(value: string): value is ThemeTagId {
  return CATEGORY_IDS.has(value) && value !== 'light' && value !== 'dark';
}
