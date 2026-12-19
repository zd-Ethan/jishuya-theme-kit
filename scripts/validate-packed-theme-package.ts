import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { ThemeKitConfig } from '../packages/theme-kit/src/config';
import { themeCatalog } from '../packages/theme-kit/src/presets';
import { WORKSPACE_ROOT } from './shared';

const PACKAGE_ARTIFACT_ROOT = path.join(WORKSPACE_ROOT, 'artifacts/npm');
const SMOKE_ROOT = path.join(WORKSPACE_ROOT, 'artifacts/packed-theme-package-smoke');

/** 执行隔离项目中的命令并继承终端输出。 */
async function runCommand(command: string, args: string[], cwd: string): Promise<void> {
  const child = spawn(command, args, {
    cwd,
    stdio: 'inherit',
  });
  const exitCode = await new Promise<number | null>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', resolve);
  });
  if (exitCode !== 0) throw new Error(`${command} 执行失败，退出码：${exitCode ?? 'unknown'}`);
}

async function resolveLatestTarball(): Promise<string> {
  const entries = (await readdir(PACKAGE_ARTIFACT_ROOT)).filter((fileName) => fileName.endsWith('.tgz'));
  assert(entries.length > 0, '没有找到 npm pack 产物。');
  const candidates = await Promise.all(
    entries.map(async (fileName) => {
      const filePath = path.join(PACKAGE_ARTIFACT_ROOT, fileName);
      return { filePath, modifiedAt: (await stat(filePath)).mtimeMs };
    }),
  );
  candidates.sort((left, right) => right.modifiedAt - left.modifiedAt);
  return candidates[0]!.filePath;
}

/** 使用已安装的 CLI 同步配置，核对目录顺序、标签及磁盘上实际保留的主题。 */
async function checkSyncedThemes(binPath: string, config: ThemeKitConfig, expectedIds: string[]): Promise<void> {
  const configPath = 'selection.config.json';
  await writeFile(path.join(SMOKE_ROOT, configPath), JSON.stringify(config), 'utf8');
  await runCommand(process.execPath, [binPath, 'sync', '--config', configPath], SMOKE_ROOT);
  const outputRoot = path.join(SMOKE_ROOT, 'public/generated-themes');
  const catalog = JSON.parse(await readFile(path.join(outputRoot, 'catalog.json'), 'utf8')) as {
    themes: Array<{ id: string; tags: string[] }>;
  };
  assert.deepEqual(catalog.themes.map(({ id }) => id), expectedIds);
  assert.deepEqual((await readdir(outputRoot)).sort(), ['catalog.json', ...expectedIds].sort());
  const tagsById = new Map(themeCatalog.map(({ id, tags }) => [id, tags]));
  for (const theme of catalog.themes) {
    assert.deepEqual(theme.tags, tagsById.get(theme.id), `${theme.id}: 同步后标签与源码不一致。`);
    await access(path.join(outputRoot, theme.id, 'manifest.json'));
  }
}

/** 在隔离项目安装真实 tarball，验证旧版白名单、全量和按分类同步。 */
async function main(): Promise<void> {
  const tarballPath = await resolveLatestTarball();
  const npmCliPath = process.env.npm_execpath;
  if (!npmCliPath) {
    throw new Error('无法定位当前 npm CLI。请通过 npm run validate:packed-theme-package 执行。');
  }
  await rm(SMOKE_ROOT, { recursive: true, force: true });
  await mkdir(SMOKE_ROOT, { recursive: true });
  await writeFile(
    path.join(SMOKE_ROOT, 'package.json'),
    `${JSON.stringify({ name: 'theme-kit-package-smoke', private: true, type: 'module' }, null, 2)}\n`,
    'utf8',
  );
  await writeFile(
    path.join(SMOKE_ROOT, 'theme-kit.config.ts'),
    `import { defineThemeKitConfig } from '@jishuya-ui/theme-kit/config';

export default defineThemeKitConfig({
  themes: ['light', 'dark', 'inspired-linear'],
  outputDir: 'public/generated-themes',
  publicBaseUrl: '/generated-themes',
});
`,
    'utf8',
  );

  try {
    await runCommand(
      process.execPath,
      [npmCliPath, 'install', tarballPath, '--no-audit', '--no-fund'],
      SMOKE_ROOT,
    );
    const binPath = path.join(
      SMOKE_ROOT,
      'node_modules/@jishuya-ui/theme-kit/bin/jishuya-theme-kit.mjs',
    );
    await runCommand(process.execPath, [binPath, 'sync'], SMOKE_ROOT);

    const outputRoot = path.join(SMOKE_ROOT, 'public/generated-themes');
    await access(path.join(outputRoot, 'light/manifest.json'));
    await access(path.join(outputRoot, 'dark/manifest.json'));
    await access(path.join(outputRoot, 'inspired-linear/manifest.json'));
    await assert.rejects(access(path.join(outputRoot, 'graphite/manifest.json')));
    const catalog = JSON.parse(await readFile(path.join(outputRoot, 'catalog.json'), 'utf8')) as {
      themes: Array<{ id: string }>;
    };
    assert.deepEqual(
      catalog.themes.map((theme) => theme.id),
      ['light', 'dark', 'inspired-linear'],
    );
    await checkSyncedThemes(binPath, { themes: 'all' }, themeCatalog.map(({ id }) => id));
    await checkSyncedThemes(
      binPath,
      { categories: ['editorial-print'] },
      themeCatalog.filter(({ tags }) => tags.includes('editorial-print')).map(({ id }) => id),
    );
    await checkSyncedThemes(
      binPath,
      {
        categories: ['editorial-print', 'bold-graphic'],
        include: ['stringers-brand-claude', 'stringers-mobile-oat-margin-light', 'inspired-linear', 'inspired-linear'],
      },
      themeCatalog.filter(({ id, tags }) =>
        tags.includes('editorial-print') || tags.includes('bold-graphic') ||
        id === 'inspired-linear' || id === 'stringers-mobile-oat-margin-light',
      ).map(({ id }) => id),
    );
  } finally {
    await rm(SMOKE_ROOT, { recursive: true, force: true });
  }

  console.log(`已通过真实 npm tarball 安装与按需同步验证：${path.basename(tarballPath)}`);
}

await main();
