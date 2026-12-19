import assert from 'node:assert/strict';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { themeCatalog } from '../packages/theme-kit/src/presets';
import { syncThemes } from '../packages/theme-kit/src/sync';
import type { ThemeCatalogItem } from '../packages/theme-kit/src/types';
import { WORKSPACE_ROOT } from './shared';

const PACKAGE_ROOT = path.join(WORKSPACE_ROOT, 'packages/theme-kit');
const SMOKE_ROOT = path.join(WORKSPACE_ROOT, 'artifacts/theme-package-smoke');

/** 通过独立 JSON 配置验证选择规则，不改写已同步的主题目录。 */
async function checkSelection(config: unknown): Promise<string[]> {
  const configPath = 'selection.config.json';
  await writeFile(path.join(SMOKE_ROOT, configPath), JSON.stringify(config), 'utf8');
  const result = await syncThemes({ cwd: SMOKE_ROOT, configPath, dryRun: true });
  return result.themeIds;
}

/** 验证包元数据、完整主题目录和 TypeScript 配置驱动的按需同步。 */
async function main(): Promise<void> {
  const packageJson = JSON.parse(
    await readFile(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'),
  ) as {
    bin?: Record<string, string>;
    exports?: Record<string, unknown>;
    files?: string[];
    version: string;
  };
  assert.equal(packageJson.bin?.['jishuya-theme-kit'], './bin/jishuya-theme-kit.mjs');
  assert(packageJson.exports?.['./config'], '缺少 config 子路径导出。');
  assert(packageJson.files?.includes('themes'), 'npm files 未包含主题资源。');

  const packagedCatalog = JSON.parse(
    await readFile(path.join(PACKAGE_ROOT, 'themes/catalog.json'), 'utf8'),
  ) as { packageVersion: string; themes: ThemeCatalogItem[] };
  assert.equal(packagedCatalog.packageVersion, packageJson.version, '主题目录与包版本不一致。');
  const expectedIds = themeCatalog.map(({ id }) => id);
  assert.deepEqual(packagedCatalog.themes.map(({ id }) => id), expectedIds, 'npm 包主题与源码不一致。');

  await rm(SMOKE_ROOT, { recursive: true, force: true });
  await mkdir(SMOKE_ROOT, { recursive: true });
  const configSource = `
import { defineThemeKitConfig } from '@jishuya-ui/theme-kit/config';

export default defineThemeKitConfig({
  themes: ['light', 'dark', 'inspired-linear'],
  outputDir: 'public/generated-themes',
  publicBaseUrl: '/generated-themes',
});
`;
  await writeFile(path.join(SMOKE_ROOT, 'theme-kit.config.ts'), configSource.trimStart(), 'utf8');

  try {
    const dryRunResult = await syncThemes({ cwd: SMOKE_ROOT, dryRun: true });
    assert.deepEqual(dryRunResult.themeIds, ['light', 'dark', 'inspired-linear']);
    await assert.rejects(access(path.join(SMOKE_ROOT, 'public/generated-themes/catalog.json')));
    assert.deepEqual(await checkSelection({ themes: 'all' }), expectedIds);
    assert.deepEqual(
      await checkSelection({ categories: ['dark'] }),
      themeCatalog.filter(({ appearance }) => appearance === 'dark').map(({ id }) => id),
    );
    assert.deepEqual(
      await checkSelection({ include: ['inspired-linear', 'light', 'inspired-linear'] }),
      ['inspired-linear', 'light'],
    );
    const result = await syncThemes({ cwd: SMOKE_ROOT });
    assert.equal(result.assetBaseUrl, '/generated-themes');
    await access(path.join(result.outputDirectory, 'light/manifest.json'));
    await access(path.join(result.outputDirectory, 'dark/manifest.json'));
    await access(path.join(result.outputDirectory, 'inspired-linear/manifest.json'));
    await assert.rejects(access(path.join(result.outputDirectory, 'graphite/manifest.json')));

    const outputCatalog = JSON.parse(
      await readFile(path.join(result.outputDirectory, 'catalog.json'), 'utf8'),
    ) as { packageVersion: string; themes: Array<{ id: string }> };
    assert.equal(outputCatalog.packageVersion, packageJson.version);
    assert.deepEqual(
      outputCatalog.themes.map((theme) => theme.id),
      ['light', 'dark', 'inspired-linear'],
    );

    // Claude 同时属于两个标签，还在 include 中出现，最终目录应只保留一项。
    const combinedIds = await checkSelection({
      themes: ['inspired-linear'],
      categories: ['editorial-print', 'bold-graphic'],
      include: ['stringers-brand-claude', 'stringers-mobile-oat-margin-light'],
    });
    assert.deepEqual(combinedIds, themeCatalog.filter(({ id, tags }) =>
      tags.includes('editorial-print') || tags.includes('bold-graphic') ||
      id === 'inspired-linear' || id === 'stringers-mobile-oat-margin-light',
    ).map(({ id }) => id));
    await assert.rejects(checkSelection({ categories: ['missing-category'] }), /未知分类/);
    await assert.rejects(checkSelection({ categories: ['dark'], include: ['missing-theme'] }), /未知主题/);
    await assert.rejects(checkSelection({ themes: 'all', categories: ['dark'] }), /不能/);
    await assert.rejects(checkSelection({ themes: 'all', include: ['light'] }), /不能/);
    await assert.rejects(checkSelection({ categories: [], include: [] }), /主题选择需提供有效/);
    await assert.rejects(checkSelection({ categories: 'dark' }), /categories/);
    await assert.rejects(checkSelection({ categories: ['dark'], include: [null] }), /include/);

    await writeFile(
      path.join(SMOKE_ROOT, 'unknown.config.ts'),
      `export default { themes: ['missing-theme'] };\n`,
      'utf8',
    );
    await assert.rejects(
      syncThemes({ cwd: SMOKE_ROOT, configPath: 'unknown.config.ts', dryRun: true }),
      /未知主题/,
    );
    await writeFile(
      path.join(SMOKE_ROOT, 'unsafe.config.ts'),
      `export default { themes: ['light'], outputDir: '../outside' };\n`,
      'utf8',
    );
    await assert.rejects(
      syncThemes({ cwd: SMOKE_ROOT, configPath: 'unsafe.config.ts', dryRun: true }),
      /outputDir 必须是业务项目内部/,
    );
    await assert.rejects(checkSelection({ themes: [] }), /主题选择需提供有效/);
    await assert.rejects(checkSelection({ themes: ['light'], outputDir: 42 }), /outputDir/);
    await writeFile(
      path.join(SMOKE_ROOT, 'reduced.config.ts'),
      `export default { themes: ['light'], outputDir: 'public/generated-themes' };\n`,
      'utf8',
    );
    const reducedResult = await syncThemes({ cwd: SMOKE_ROOT, configPath: 'reduced.config.ts' });
    assert.equal(reducedResult.assetBaseUrl, '/generated-themes');
    await assert.rejects(access(path.join(result.outputDirectory, 'dark/manifest.json')));
  } finally {
    await rm(SMOKE_ROOT, { recursive: true, force: true });
  }

  console.log('已通过 npm 包元数据、TypeScript 配置和按需主题同步验证。');
}

await main();
