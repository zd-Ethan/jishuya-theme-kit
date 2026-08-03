import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { allThemes } from '../packages/theme-kit/src/presets';
import type { ThemeAssetManifest } from '../packages/theme-kit/src/types';
import { sha256, WORKSPACE_ROOT } from './shared';

const DEFAULT_RELEASE_ROOT = path.join(WORKSPACE_ROOT, 'generated/release');
const ASSET_KEYS = [
  'semantic',
  'arco',
  'arcoVariables',
  'naive',
  'naiveJson',
  'naiveReport',
  'vxe',
] as const;

interface ReleaseManifest {
  schemaVersion: 1;
  packageName: string;
  packageVersion: string;
  assetRoot: string;
  themes: Array<{ id: string; resourceVersion: string; path: string }>;
}

function resolveReleaseRoot(): string {
  const configured = process.env.THEME_EXPORT_DIR?.trim();
  if (!configured) return DEFAULT_RELEASE_ROOT;
  return path.isAbsolute(configured) ? configured : path.join(WORKSPACE_ROOT, configured);
}

function ensureRelativePath(value: string, message: string): void {
  assert(!path.isAbsolute(value), message);
  assert(!value.split(/[\\/]/).includes('..'), message);
}

async function main(): Promise<void> {
  const releaseRoot = resolveReleaseRoot();
  const releaseManifest = JSON.parse(
    await readFile(path.join(releaseRoot, 'manifest.json'), 'utf8'),
  ) as ReleaseManifest;
  const packageJson = JSON.parse(
    await readFile(path.join(WORKSPACE_ROOT, 'packages/theme-kit/package.json'), 'utf8'),
  ) as { version: string };

  assert.equal(releaseManifest.schemaVersion, 1, '发布清单版本必须为 1。');
  assert.equal(releaseManifest.packageName, '@jishuya-ui/theme-kit', '发布包名不一致。');
  assert.equal(releaseManifest.packageVersion, packageJson.version, '发布版本与包版本不一致。');
  assert.equal(releaseManifest.assetRoot, 'themes', '发布资源根目录不一致。');
  assert.equal(releaseManifest.themes.length, allThemes.length, '默认发布必须包含全部 82 套主题。');

  for (const entry of releaseManifest.themes) {
    const recipe = allThemes.find((theme) => theme.id === entry.id);
    assert(recipe, `发布清单包含未知主题：${entry.id}`);
    ensureRelativePath(entry.path, `${entry.id}: 发布目录路径不安全。`);
    const themeDirectory = path.join(releaseRoot, entry.path);
    const manifest = JSON.parse(
      await readFile(path.join(themeDirectory, 'manifest.json'), 'utf8'),
    ) as ThemeAssetManifest;
    assert.equal(manifest.schemaVersion, 2, `${entry.id}: 主题清单版本不一致。`);
    assert.equal(manifest.id, entry.id, `${entry.id}: 主题清单 ID 不一致。`);
    assert.equal(manifest.resourceVersion, entry.resourceVersion, `${entry.id}: 资源版本不一致。`);

    for (const assetKey of ASSET_KEYS) {
      const assetFile = manifest.assets[assetKey];
      ensureRelativePath(assetFile, `${entry.id}: ${assetKey} 资源路径不安全。`);
      assert.match(
        assetFile,
        /\.[0-9a-f]{12}\.[^.]+$/,
        `${entry.id}: ${assetKey} 没有内容哈希文件名。`,
      );
      const content = await readFile(path.join(themeDirectory, assetFile));
      assert.equal(
        sha256(content),
        manifest.assetHashes[assetKey],
        `${entry.id}: ${assetKey} 内容哈希不一致。`,
      );
    }
    assert.equal(manifest.source, recipe.source, `${entry.id}: 来源与 Recipe 不一致。`);
    assert.equal(manifest.appearance, recipe.appearance, `${entry.id}: 明暗外观与 Recipe 不一致。`);
  }

  console.log(`已通过 ${releaseManifest.themes.length} 套内容哈希主题发布资源校验。`);
}

await main();
