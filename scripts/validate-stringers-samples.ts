import assert from 'node:assert/strict';

import { getThemeRecipe } from '../packages/theme-kit/src/presets';

// 独立对照来源规范的画布、正文和 PC 控件强调色，避免误选装饰色或另一个外观。
const SAMPLES = [
  ['stringers-brand-032c', '#ffffff', '#000000', '#ef3340'],
  ['stringers-brand-a24', '#0a0a0a', '#f2f0ea', '#f2f0ea'],
  ['stringers-brand-apple', '#f3f4f6', '#111114', '#1a9e6f'],
  ['stringers-brand-calm', '#0a1230', '#f3f6fc', '#c7e6f3'],
  ['stringers-brand-flos', '#edeae4', '#141413', '#b67a2c'],
  ['stringers-brand-loom', '#f6f5fd', '#1c1b3a', '#625df5'],
  ['stringers-brand-netflix', '#000000', '#ffffff', '#e50914'],
  ['stringers-brand-phantom', '#1c1c1c', '#ffffff', '#ab9ff2'],
  ['stringers-brand-ramp', '#f4f2f0', '#0c0a08', '#899114'],
  ['stringers-brand-stripe-press', '#e8e7e0', '#191715', '#191715'],
  ['stringers-brand-suno', '#101012', '#f7f4ef', '#f7f4ef'],
  ['stringers-brand-zed', '#282c33', '#dce0e5', '#74ade8'],
  ['stringers-brand-zeiss', '#f4f6f9', '#141a22', '#0a4ab4'],
  ['stringers-mobile-acid-starburst-dark', '#050506', '#ffffff', '#c6ff1f'],
  ['stringers-mobile-afterglow-ridges-light', '#fef4e8', '#3a1a0c', '#3a1a0c'],
  ['stringers-mobile-dawn-chapter-light', '#faf8f5', '#1c1a17', '#d86e35'],
  ['stringers-mobile-dotgrid-anthem-dark', '#0a0a0b', '#f5f5f2', '#f7f7f4'],
  ['stringers-mobile-iris-rungs-dark', '#101116', '#f4f3ee', '#6659ff'],
  ['stringers-mobile-ivory-tide-light', '#faf8f3', '#1f1e1b', '#1f1e1b'],
  ['stringers-mobile-onyx-chapters-dark', '#000000', '#ffffff', '#ffffff'],
  ['stringers-mobile-peach-cumulus-light', '#fbf8f4', '#1d2233', '#d9603a'],
  ['stringers-mobile-sesame-griddle-light', '#f5ebdc', '#502314', '#d62300'],
  ['stringers-mobile-shard-halo-dark', '#121212', '#ffffff', '#f8b830'],
  ['stringers-mobile-wobble-drops-light', '#f0eee4', '#1e1d1a', '#1e1d1a'],
  ['stringers-mobile-zap-decal-dark', '#4406be', '#ffffff', '#ff9414'],
] as const;

for (const [id, canvas, text, primary] of SAMPLES) {
  const theme = getThemeRecipe(id);
  assert(theme, '缺少主题 ' + id);
  assert.equal(theme.colors.canvas, canvas, id + ' 画布色');
  assert.equal(theme.colors.textPrimary, text, id + ' 正文色');
  assert.equal(theme.colors.primary, primary, id + ' 主按钮色');
}
console.log('已通过 ' + SAMPLES.length + ' 套 Stringers 桌面配色回归检查。');
