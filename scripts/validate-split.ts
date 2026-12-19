import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { ADAPTER_ASSETS, type ThemeAdapter } from '../packages/theme-kit/src/config';
import type { RuntimeThemeManifest } from '../packages/theme-kit/src/types';
import { WORKSPACE_ROOT } from './shared';

const npmCli = process.env.npm_execpath;
const { version } = JSON.parse(await readFile(path.join(WORKSPACE_ROOT, 'packages/theme-kit/package.json'), 'utf8'));
const adapters = Object.keys(ADAPTER_ASSETS) as ThemeAdapter[];
const kitRoot = path.join(WORKSPACE_ROOT, 'packages/theme-kit/themes');
const ids: string[] = JSON.parse(await readFile(path.join(kitRoot, 'catalog.json'), 'utf8')).themes.map(({ id }: { id: string }) => id);

/** 只有包含 Arco 的目录才能引用共享样式，且磁盘中仅保留一份。 */
async function verifyBase(directory: string, hasArco: boolean, themes: string[]): Promise<void> {
  const { arcoBase } = JSON.parse(await readFile(path.join(directory, 'catalog.json'), 'utf8'));
  const files = ['catalog.json', ...themes];
  if (hasArco) {
    assert.match(arcoBase.file, /^arco-base\.[a-f0-9]{12}\.css$/);
    const css = await readFile(path.join(directory, arcoBase.file));
    assert.equal(createHash('sha256').update(css).digest('hex'), arcoBase.hash);
    files.push(arcoBase.file);
  } else assert.equal(arcoBase, undefined);
  assert.deepEqual((await readdir(directory)).sort(), files.sort());
}

/** 对照完整包逐文件检查，防止未选资源、配方或错误哈希进入部署目录。 */
async function verifyTheme(directory: string, id: string, selection: ThemeAdapter[]): Promise<void> {
  const root = path.join(directory, id);
  const manifest: RuntimeThemeManifest = JSON.parse(await readFile(path.join(root, 'manifest.json'), 'utf8'));
  const original: RuntimeThemeManifest = JSON.parse(await readFile(path.join(kitRoot, id, 'manifest.json'), 'utf8'));
  const keys = selection.map((name) => ADAPTER_ASSETS[name]).sort();
  assert.equal(manifest.id, id);
  assert.deepEqual(manifest.arcoBase, selection.includes('arco') ? original.arcoBase : undefined);
  assert.equal(manifest.packageVersion, version);
  assert.deepEqual(Object.keys(manifest.assets).sort(), keys);
  assert.deepEqual(Object.keys(manifest.assetHashes).sort(), keys);
  assert.deepEqual((await readdir(root)).sort(), ['manifest.json', ...Object.values(manifest.assets)].sort());
  for (const key of keys) {
    const file = manifest.assets[key]!;
    const bytes = await readFile(path.join(root, file));
    assert.equal(file, original.assets[key]);
    assert.equal(manifest.assetHashes[key], original.assetHashes[key]);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), original.assetHashes[key]);
    if (key !== 'semantic') assert(!bytes.includes('var(--theme-'), `${id} 的 ${key} 依赖语义变量`);
  }
}

/** 每次从空目录安装本地 tarball，避开仓库依赖提升造成的假阳性。 */
async function verifyInstall(name: 'arco' | 'naive' | 'vxe' | 'kit'): Promise<void> {
  assert(npmCli);
  const cwd = await mkdtemp(path.join(tmpdir(), 'jishuya-split-'));
  const scope = path.join(cwd, 'node_modules/@jishuya-ui');
  const root = path.join(scope, 'theme-' + name);
  const output = path.join(cwd, 'public/generated-themes');
  const bin = path.join(root, 'bin/jishuya-theme-kit.mjs');
  const tarball = path.join(WORKSPACE_ROOT, 'artifacts/npm', `jishuya-ui-theme-${name}-${version}.tgz`);
  const sync = async (chosen?: unknown, failure?: RegExp, dry = false, themes: string[] | 'all' = ['light', 'dark']) => {
    await writeFile(path.join(cwd, 'theme-kit.config.json'), JSON.stringify({ adapters: chosen, themes }));
    const result = spawnSync(process.execPath, [bin, 'sync', ...(dry ? ['--dry-run'] : [])], { cwd, encoding: 'utf8' });
    if (failure) {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, failure);
    } else assert.equal(result.status, 0, result.stderr);
  };
  try {
    await writeFile(path.join(cwd, 'package.json'), JSON.stringify({ name: 'split-test', private: true, type: 'module' }));
    execFileSync(process.execPath, [npmCli, 'install', '--no-fund', '--no-audit', '--prefer-offline', tarball], { cwd, stdio: 'pipe' });
    assert.deepEqual(await readdir(scope), ['theme-' + name]);
    const executable = process.platform === 'win32' ? 'jishuya-theme-kit.cmd' : 'jishuya-theme-kit';
    await access(path.join(cwd, 'node_modules/.bin', executable));
    const packageName = '@jishuya-ui/theme-' + name;
    execFileSync(process.execPath, ['--input-type=module', '-e',
      `import { ThemeRuntime } from '${packageName}/runtime'; new ThemeRuntime({ document: {}, assetBaseUrl: '/' });`,
    ], { cwd });
    const configPath = path.join(cwd, 'theme-kit.config.ts');
    await writeFile(configPath, `import { defineThemeKitConfig } from '${packageName}/config';
export default defineThemeKitConfig({ themes: ['light', 'dark'] });`);
    execFileSync(process.execPath, [bin, 'sync', '--dry-run'], { cwd, stdio: 'pipe' });
    await rm(configPath);
    await sync([], /adapters/);
    await sync(['unknown'], /adapters/);
    await sync(undefined, undefined, true);
    await assert.rejects(readdir(output), { code: 'ENOENT' });
    if (name === 'kit') {
      await sync();
      assert.deepEqual((await readdir(path.join(output, 'light'))).sort(), (await readdir(path.join(kitRoot, 'light'))).sort());
      for (let mask = 1; mask < 1 << adapters.length; mask++) {
        const selection = adapters.filter((_, index) => mask & (1 << index));
        await sync(selection);
        await verifyBase(output, selection.includes('arco'), ['light', 'dark']);
        await verifyTheme(output, 'light', selection);
        await verifyTheme(output, 'dark', selection);
      }
      console.log('通过完整版默认配置和 15 种组合');
      return;
    }
    await sync([name, name === 'arco' ? 'naive' : 'arco'], /@jishuya-ui\/theme-kit/);
    await sync(undefined, undefined, false, 'all');
    const packaged = path.join(root, 'themes');
    for (const dir of [packaged, output]) {
      await verifyBase(dir, name === 'arco', ids);
    }
    for (let index = 0; index < ids.length; index += 16) {
      await Promise.all(ids.slice(index, index + 16).map(async (id) => {
        await verifyTheme(packaged, id, [name, 'semantic']);
        await verifyTheme(output, id, [name]);
      }));
    }
    const keep = path.join(output, 'light/owned.txt');
    await writeFile(keep, 'user');
    await sync([name, name, 'semantic']);
    await verifyTheme(output, 'dark', [name, 'semantic']);
    await verifyBase(output, name === 'arco', ['dark', 'light']);
    await sync();
    assert.equal((await readdir(path.join(output, 'light'))).length, 3);
    await verifyTheme(output, 'dark', [name]);
    // 旧清单损坏时，其他主题、已部署文件和目录索引必须保持原样。
    const light = path.join(output, 'light/manifest.json');
    const original = await readFile(light);
    const catalog = await readFile(path.join(output, 'catalog.json'));
    await writeFile(light, '{');
    await sync([name, 'semantic'], /清单|JSON/, false, ['light']);
    await verifyTheme(output, 'dark', [name]);
    assert.equal(await readFile(light, 'utf8'), '{');
    assert.deepEqual(await readFile(path.join(output, 'catalog.json')), catalog);
    assert.equal((await readdir(path.dirname(light))).length, 3);
    await writeFile(light, original);
    const info = path.join(root, 'package.json');
    const meta = JSON.parse(await readFile(info, 'utf8'));
    await writeFile(info, JSON.stringify({ ...meta, version: '0.0.0' }));
    await sync(undefined, /版本不一致/);
    await writeFile(info, JSON.stringify(meta));
    const manifest = JSON.parse(await readFile(path.join(packaged, 'light/manifest.json'), 'utf8'));
    if (name === 'arco') {
      const base = path.join(packaged, manifest.arcoBase.file);
      const saved = await readFile(base);
      await writeFile(base, 'invalid');
      await sync(undefined, /共享样式哈希不一致/);
      await verifyBase(output, true, ['light', 'dark']);
      await writeFile(base, saved);
      await writeFile(path.join(packaged, 'light/manifest.json'), JSON.stringify({ ...manifest, arcoBase: null }));
      await sync(undefined, /共享样式与目录不一致/, true);
      await writeFile(path.join(packaged, 'light/manifest.json'), JSON.stringify(manifest));
    }
    await writeFile(path.join(packaged, 'light', manifest.assets[ADAPTER_ASSETS[name]]), 'invalid');
    await sync(undefined, /哈希不一致/);
    assert.equal(await readFile(keep, 'utf8'), 'user');
    console.log(`通过 ${name} 独立安装与同步，${ids.length} 套主题`);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

for (const name of ['arco', 'naive', 'vxe', 'kit'] as const) await verifyInstall(name);
