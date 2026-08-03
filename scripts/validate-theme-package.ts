import assert from 'node:assert/strict';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { syncThemes } from '../packages/theme-kit/src/sync';
import { WORKSPACE_ROOT } from './shared';

const PACKAGE_ROOT = path.join(WORKSPACE_ROOT, 'packages/theme-kit');
const SMOKE_ROOT = path.join(WORKSPACE_ROOT, 'artifacts/theme-package-smoke');

/** 验证包元数据、82 套资源和 TypeScript 配置驱动的按需同步。 */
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
  ) as { packageVersion: string; themes: Array<{ id: string }> };
  assert.equal(packagedCatalog.packageVersion, packageJson.version, '主题目录与包版本不一致。');
  assert.equal(packagedCatalog.themes.length, 82, 'npm 包主题数量必须为 82。');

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
  await writeFile(
    path.join(SMOKE_ROOT, 'all.config.json'),
    `${JSON.stringify({ themes: 'all' }, null, 2)}\n`,
    'utf8',
  );

  try {
    const dryRunResult = await syncThemes({ cwd: SMOKE_ROOT, dryRun: true });
    assert.deepEqual(dryRunResult.themeIds, ['light', 'dark', 'inspired-linear']);
    await assert.rejects(access(path.join(SMOKE_ROOT, 'public/generated-themes/catalog.json')));
    const allThemesResult = await syncThemes({
      cwd: SMOKE_ROOT,
      configPath: 'all.config.json',
      dryRun: true,
    });
    assert.equal(allThemesResult.themeIds.length, 82);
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
    await writeFile(
      path.join(SMOKE_ROOT, 'invalid.config.json'),
      `${JSON.stringify({ themes: [], outputDir: 42 }, null, 2)}\n`,
      'utf8',
    );
    await assert.rejects(
      syncThemes({ cwd: SMOKE_ROOT, configPath: 'invalid.config.json', dryRun: true }),
      /themes 必须是 all/,
    );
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
