import assert from 'node:assert/strict';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { themeCatalog } from '../packages/theme-kit/src/presets';
import type { ThemeAssetManifest, ThemeCatalogItem } from '../packages/theme-kit/src/types';
import { WORKSPACE_ROOT } from './shared';

const RELEASE_ROOT = path.join(WORKSPACE_ROOT, 'generated/release');
const PACKAGE_ROOT = path.join(WORKSPACE_ROOT, 'packages/theme-kit');
const PACKAGE_THEME_ROOT = path.join(PACKAGE_ROOT, 'themes');

interface ReleaseThemeEntry extends ThemeCatalogItem {
  resourceVersion: string;
  path: string;
}

interface ReleaseManifest {
  arcoBase: NonNullable<ThemeAssetManifest['arcoBase']>;
  schemaVersion: 1;
  packageName: '@jishuya-ui/theme-kit';
  packageVersion: string;
  generatedAt: string;
  assetRoot: 'themes';
  themes: ReleaseThemeEntry[];
}

/** 将已校验的 release 资源整理为 npm 包内的扁平主题目录。 */
async function main(): Promise<void> {
  const relativeTarget = path.relative(PACKAGE_ROOT, PACKAGE_THEME_ROOT);
  assert(relativeTarget === 'themes', 'npm 主题暂存目录超出预期范围。');
  const releaseManifest = JSON.parse(
    await readFile(path.join(RELEASE_ROOT, 'manifest.json'), 'utf8'),
  ) as ReleaseManifest;
  const packageJson = JSON.parse(
    await readFile(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'),
  ) as { name: string; version: string };

  assert.equal(releaseManifest.schemaVersion, 1, 'release 清单版本无效。');
  assert.equal(releaseManifest.packageName, packageJson.name, 'release 包名不一致。');
  assert.equal(releaseManifest.packageVersion, packageJson.version, 'release 包版本不一致。');
  assert.deepEqual(
    releaseManifest.themes.map(({ id }) => id),
    themeCatalog.map(({ id }) => id),
    'npm 包必须按源码目录顺序暂存全部主题。',
  );

  await rm(PACKAGE_THEME_ROOT, { recursive: true, force: true });
  await mkdir(PACKAGE_THEME_ROOT, { recursive: true });
  const { arcoBase } = releaseManifest;
  assert.match(arcoBase.file, /^arco-base\.[a-f0-9]{12}\.css$/);
  await cp(path.join(RELEASE_ROOT, 'themes', arcoBase.file), path.join(PACKAGE_THEME_ROOT, arcoBase.file));
  for (const theme of releaseManifest.themes) {
    assert.match(theme.id, /^[a-z0-9-]+$/, `主题 ID 不安全：${theme.id}`);
    const normalizedThemePath = theme.path.replaceAll('\\', '/');
    assert.equal(normalizedThemePath, `themes/${theme.id}`, `主题发布路径无效：${theme.path}`);
    await cp(path.join(RELEASE_ROOT, normalizedThemePath), path.join(PACKAGE_THEME_ROOT, theme.id), {
      recursive: true,
    });
  }

  const catalog = {
    arcoBase,
    schemaVersion: 1,
    packageName: releaseManifest.packageName,
    packageVersion: releaseManifest.packageVersion,
    generatedAt: releaseManifest.generatedAt,
    themes: releaseManifest.themes.map((theme) => ({
      id: theme.id,
      name: theme.name,
      shortName: theme.shortName,
      description: theme.description,
      source: theme.source,
      appearance: theme.appearance,
      archetype: theme.archetype,
      tags: theme.tags,
      swatches: theme.swatches,
      resourceVersion: theme.resourceVersion,
    })),
  };
  await writeFile(
    path.join(PACKAGE_THEME_ROOT, 'catalog.json'),
    `${JSON.stringify(catalog, null, 2)}\n`,
    'utf8',
  );
  console.log(`已暂存 ${catalog.themes.length} 套 npm 包主题资源。`);
}

await main();
