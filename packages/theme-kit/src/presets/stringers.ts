import stringersRecipeInputsJson from '../../../../sources/stringers-recipe-inputs.json';

import { isThemeTagId } from '../categories';
import { createThemeRecipe } from '../factory';
import type { ThemeArchetypeId, ThemeRecipe, ThemeRecipePatch, ThemeTagId } from '../types';

interface StringersRecipeInput {
  id: string;
  name: string;
  description: string;
  sourcePath: string;
  sourceHash: string;
  mode: 'light' | 'dark';
  tags: string[];
  colors: ThemeRecipePatch['colors'] & { surface: string };
  sourceType: 'mobile-style' | 'brand-system';
}

// 沿用桌面端控件尺寸与排版，不复制移动规范中的触控区和字号。
const ARCHETYPE_BY_TAG: Array<[ThemeTagId, ThemeArchetypeId]> = [
  ['hero-metric', 'precision'], ['data-console', 'terminal'], ['tactile-tool', 'precision'],
  ['editorial-list', 'soft'], ['timeline-tracker', 'neutral'], ['playful-guide', 'soft'],
  ['atmosphere-media', 'immersive'], ['visual-grid', 'immersive'], ['retro-tactile', 'retro'],
  ['serif', 'soft'],
];

/** 由风格标签选择对应的桌面母版。 */
function getArchetype(tags: ThemeTagId[], mode: 'light' | 'dark'): ThemeArchetypeId {
  return ARCHETYPE_BY_TAG.find(([tag]) => tags.includes(tag))?.[1] ?? (mode === 'dark' ? 'immersive' : 'neutral');
}

/** 来源色已在导入时完成明暗分离和可读性处理。 */
function createStringersTheme(input: StringersRecipeInput): ThemeRecipe {
  const tags = input.tags.filter(isThemeTagId);
  const colors = input.colors;
  const appearance = input.mode === 'dark' ? '深色' : '浅色';
  return createThemeRecipe({
    id: input.id,
    name: 'Stringers · ' + input.name + (input.sourceType === 'brand-system' ? ' 品牌灵感' : ' ' + appearance),
    shortName: input.name.length > 14 ? input.name.slice(0, 14) : input.name,
    description: input.description,
    source: 'stringers',
    appearance: input.mode,
    archetype: getArchetype(tags, input.mode),
    tags,
    swatches: [colors.canvas, colors.surface, colors.primary],
    colors,
    compatibility: {
      sourcePath: input.sourcePath,
      sourceHash: input.sourceHash,
      fontFallback: '使用规范描述中的系统字体或宿主回退字体。',
    },
  });
}

const sourceStyles = (stringersRecipeInputsJson as { styles: StringersRecipeInput[] }).styles;
export const stringersThemes = sourceStyles.map(createStringersTheme);
