import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { clipThemes } from '../packages/theme-kit/src/presets/clip';
import { getThemeRecipe } from '../packages/theme-kit/src/presets';
import type { ThemeAppearance } from '../packages/theme-kit/src/types';

interface ClipThemeDefinition {
  id: string;
  appearance: ThemeAppearance;
}

interface ClipThemesModule {
  EDITOR_THEMES: ClipThemeDefinition[];
  normalizeThemeId(value: unknown): string;
  resolveThemeAppearance(themeId: string): ThemeAppearance;
}

interface ClipWindowThemeModule {
  DEFAULT_DESKTOP_WINDOW_THEME: string;
  resolveDesktopWindowTheme(value: unknown): { appearance: ThemeAppearance };
}

interface ClipPackageJson {
  dependencies?: Record<string, string>;
}

const CLIP_PROJECT_ROOT = path.resolve(process.env.CLIP_PROJECT_ROOT ?? 'D:/project/clip');
const REQUIRED_LEGACY_FILES = [
  'src/assets/base.css',
  'src/assets/component-theme-scales.css',
  'src/lib/naive-theme.ts',
  'src/lib/themes.ts',
  'src/stores/theme.ts',
  'desktop/shared/window-theme.ts',
];
const REQUIRED_INTEGRATION_FILES = ['env.d.ts', 'package.json', 'src/App.vue'];

/** 从 Clip 当前源码加载主题契约，不修改旧主题实现。 */
async function loadClipContract(): Promise<{
  themes: ClipThemesModule;
  windowThemes: ClipWindowThemeModule;
}> {
  await Promise.all(REQUIRED_LEGACY_FILES.map((file) => access(path.join(CLIP_PROJECT_ROOT, file))));
  const [themes, windowThemes] = await Promise.all([
    import(pathToFileURL(path.join(CLIP_PROJECT_ROOT, 'src/lib/themes.ts')).href),
    import(pathToFileURL(path.join(CLIP_PROJECT_ROOT, 'desktop/shared/window-theme.ts')).href),
  ]);
  return {
    themes: themes as ClipThemesModule,
    windowThemes: windowThemes as ClipWindowThemeModule,
  };
}

/** 校验 Clip 新运行时仍处于默认关闭、失败可回退的试点状态。 */
async function validateTrialIntegration(): Promise<void> {
  await Promise.all(REQUIRED_INTEGRATION_FILES.map((file) => access(path.join(CLIP_PROJECT_ROOT, file))));
  const [packageSource, envSource, storeSource, appSource] = await Promise.all([
    readFile(path.join(CLIP_PROJECT_ROOT, 'package.json'), 'utf8'),
    readFile(path.join(CLIP_PROJECT_ROOT, 'env.d.ts'), 'utf8'),
    readFile(path.join(CLIP_PROJECT_ROOT, 'src/stores/theme.ts'), 'utf8'),
    readFile(path.join(CLIP_PROJECT_ROOT, 'src/App.vue'), 'utf8'),
  ]);
  const packageJson = JSON.parse(packageSource) as ClipPackageJson;

  assert.equal(
    packageJson.dependencies?.['@jishuya/theme-kit'],
    'file:../jishuya-theme-kit/packages/theme-kit',
    'Clip 未通过本地依赖接入 Theme Kit',
  );
  assert.match(envSource, /VITE_CLIP_THEME_KIT_ENABLED\?: string/, '缺少 Theme Kit 功能开关类型');
  assert.match(
    envSource,
    /VITE_CLIP_THEME_KIT_ASSET_BASE_URL\?: string/,
    '缺少 Theme Kit 资源地址类型',
  );
  assert.match(
    storeSource,
    /import\.meta\.env\.VITE_CLIP_THEME_KIT_ENABLED\s*===\s*['"]true['"]/,
    'Theme Kit 功能开关必须仅在显式设置 true 时开启',
  );
  assert.match(
    storeSource,
    /import\.meta\.env\.VITE_CLIP_THEME_KIT_ASSET_BASE_URL/,
    'Clip Store 未读取 Theme Kit 资源地址',
  );
  assert.match(storeSource, /new ThemeRuntime\(/, 'Clip Store 未创建 ThemeRuntime');
  assert.match(storeSource, /themeKitRuntime\?\.reset\(\)/, 'Clip 回退前未卸载 Theme Kit 资源');
  assert.match(
    storeSource,
    /catch\s*\([^)]*\)\s*\{[\s\S]*?applyLegacyTheme\(theme\);/,
    'Theme Kit 加载失败时未回退 Clip 旧主题',
  );
  assert.match(appSource, /themeKitNaiveOverrides/, 'Clip 根组件未接收 Theme Kit 的 Naive overrides');
  assert.match(appSource, /themeKitAppearance/, 'Clip 根组件未同步 Theme Kit 明暗外观');
}

async function main(): Promise<void> {
  const { themes, windowThemes } = await loadClipContract();
  const legacyIds = themes.EDITOR_THEMES.map((theme) => theme.id);
  const kitIds = clipThemes.map((theme) => theme.id);

  assert.deepEqual(kitIds, legacyIds, 'Theme Kit 的 Clip 主题 ID 或顺序与旧项目不一致');
  assert.equal(themes.normalizeThemeId('__unknown-theme__'), 'light', 'Clip 默认回退不再是 light');
  assert.equal(windowThemes.DEFAULT_DESKTOP_WINDOW_THEME, 'light', '桌面窗口默认主题不再是 light');

  for (const legacyTheme of themes.EDITOR_THEMES) {
    const kitTheme = getThemeRecipe(legacyTheme.id);
    assert.ok(kitTheme, `Theme Kit 缺少 Clip 主题：${legacyTheme.id}`);
    assert.equal(kitTheme.source, 'clip', `${legacyTheme.id} 的来源不再是 clip`);
    assert.equal(
      kitTheme.appearance,
      themes.resolveThemeAppearance(legacyTheme.id),
      `${legacyTheme.id} 的编辑器深浅映射不一致`,
    );
    assert.equal(
      kitTheme.appearance,
      windowThemes.resolveDesktopWindowTheme(legacyTheme.id).appearance,
      `${legacyTheme.id} 的桌面窗口深浅映射不一致`,
    );
  }

  await validateTrialIntegration();

  console.log(
    `已通过 Clip ${legacyIds.length} 套旧主题兼容契约，以及默认关闭、失败回退的 Theme Kit 试点接入检查。`,
  );
}

await main();
