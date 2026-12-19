import assert from 'node:assert/strict';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { allThemes } from '../packages/theme-kit/src/presets';
import type { ThemeAssetManifest, ThemeCatalogItem } from '../packages/theme-kit/src/types';
import { sha256, WORKSPACE_ROOT } from './shared';

const SOURCE_ROOT = path.join(WORKSPACE_ROOT, 'public/generated-themes');
const DEFAULT_OUTPUT_ROOT = path.join(WORKSPACE_ROOT, 'generated/release');
const EXPORT_BATCH_SIZE = 16;
const ASSET_KEYS = [
  'semantic',
  'arco',
  'arcoVariables',
  'naive',
  'naiveJson',
  'naiveReport',
  'vxe',
] as const;

interface ReleaseThemeEntry extends ThemeCatalogItem {
  resourceVersion: string;
  path: string;
}

type ArcoBase = NonNullable<ThemeAssetManifest['arcoBase']>;

interface ReleaseManifest {
  arcoBase: ArcoBase;
  schemaVersion: 1;
  packageName: '@jishuya-ui/theme-kit';
  packageVersion: string;
  generatedAt: string;
  assetRoot: 'themes';
  themes: ReleaseThemeEntry[];
}

function resolveWorkspacePath(value: string | undefined, fallback: string): string {
  if (!value?.trim()) return fallback;
  return path.isAbsolute(value) ? value : path.join(WORKSPACE_ROOT, value);
}

function resolveSelectedThemes(): ThemeCatalogItem[] {
  const whitelist = process.env.THEMES?.split(',').map((value) => value.trim()).filter(Boolean);
  if (!whitelist?.length) return allThemes;
  const selected = allThemes.filter((theme) => whitelist.includes(theme.id));
  const unknown = whitelist.filter((id) => !selected.some((theme) => theme.id === id));
  assert(unknown.length === 0, `未知主题白名单：${unknown.join(', ')}`);
  return selected;
}

function addContentHash(fileName: string, contentHash: string): string {
  const extension = path.extname(fileName);
  const stem = path.basename(fileName, extension);
  return `${stem}.${contentHash.slice(0, 12)}${extension}`;
}

/** 将一个已生成主题复制为内容哈希资源，并更新它的资源清单。 */
async function exportTheme(theme: ThemeCatalogItem, outputRoot: string, arcoBase: ArcoBase): Promise<ReleaseThemeEntry> {
  const sourceDirectory = path.join(SOURCE_ROOT, theme.id);
  const outputDirectory = path.join(outputRoot, 'themes', theme.id);
  const sourceManifest = JSON.parse(
    await readFile(path.join(sourceDirectory, 'manifest.json'), 'utf8'),
  ) as ThemeAssetManifest;
  assert(sourceManifest.schemaVersion === 2, `${theme.id}: 源产物不是第二版清单。`);
  await rm(outputDirectory, { recursive: true, force: true });
  await mkdir(outputDirectory, { recursive: true });

  const exportedAssets = { ...sourceManifest.assets };
  const exportedHashes = { ...sourceManifest.assetHashes };
  for (const assetKey of ASSET_KEYS) {
    const sourceFile = sourceManifest.assets[assetKey];
    const sourcePath = path.join(sourceDirectory, sourceFile);
    const content = await readFile(sourcePath);
    const contentHash = sha256(content);
    assert.equal(
      contentHash,
      sourceManifest.assetHashes[assetKey],
      `${theme.id}: ${assetKey} 源资源哈希不一致。`,
    );
    const exportedFile = addContentHash(sourceFile, contentHash);
    await copyFile(sourcePath, path.join(outputDirectory, exportedFile));
    exportedAssets[assetKey] = exportedFile;
    exportedHashes[assetKey] = contentHash;
  }

  assert.equal(sourceManifest.arcoBase?.hash, arcoBase.hash, theme.id + ': 共享样式已更新，请重新生成主题');
  const bundleHash = sha256(JSON.stringify({ ...exportedHashes, arcoBase: arcoBase.hash }));
  const manifest: ThemeAssetManifest = {
    ...sourceManifest,
    arcoBase,
    generatedAt: new Date().toISOString(),
    resourceVersion: `${sourceManifest.packageVersion}-${bundleHash.slice(0, 12)}`,
    assets: exportedAssets,
    assetHashes: exportedHashes,
  };
  await writeFile(
    path.join(outputDirectory, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );

  return {
    id: theme.id,
    name: theme.name,
    shortName: theme.shortName,
    description: theme.description,
    source: theme.source,
    appearance: theme.appearance,
    archetype: theme.archetype,
    tags: theme.tags,
    swatches: theme.swatches,
    resourceVersion: manifest.resourceVersion,
    path: `themes/${theme.id}`,
  };
}

async function main(): Promise<void> {
  const selectedThemes = resolveSelectedThemes();
  const outputRoot = resolveWorkspacePath(process.env.THEME_EXPORT_DIR, DEFAULT_OUTPUT_ROOT);
  const base = await readFile(path.join(SOURCE_ROOT, 'arco-base.css'));
  const hash = sha256(base);
  const arcoBase = { file: addContentHash('arco-base.css', hash), hash };
  await mkdir(path.join(outputRoot, 'themes'), { recursive: true });
  await writeFile(path.join(outputRoot, 'themes', arcoBase.file), base);
  // 分批导出以限制同时打开的文件数量，并保留目录顺序。
  const entries: ReleaseThemeEntry[] = [];
  for (let offset = 0; offset < selectedThemes.length; offset += EXPORT_BATCH_SIZE) {
    const batch = selectedThemes.slice(offset, offset + EXPORT_BATCH_SIZE);
    entries.push(...await Promise.all(batch.map((theme) => exportTheme(theme, outputRoot, arcoBase))));
  }
  const packageJson = JSON.parse(
    await readFile(path.join(WORKSPACE_ROOT, 'packages/theme-kit/package.json'), 'utf8'),
  ) as { version: string };
  const releaseManifest: ReleaseManifest = {
    schemaVersion: 1,
    packageName: '@jishuya-ui/theme-kit',
    packageVersion: packageJson.version,
    generatedAt: new Date().toISOString(),
    assetRoot: 'themes',
    arcoBase,
    themes: entries,
  };
  await mkdir(outputRoot, { recursive: true });
  await writeFile(
    path.join(outputRoot, 'manifest.json'),
    `${JSON.stringify(releaseManifest, null, 2)}\n`,
    'utf8',
  );
  console.log(`已导出 ${entries.length} 套内容哈希主题到 ${path.relative(WORKSPACE_ROOT, outputRoot)}。`);
}

await main();
