import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { ADAPTER_ASSETS } from '../packages/theme-kit/src/config';
import type { RuntimeThemeManifest, ThemeAssetManifest } from '../packages/theme-kit/src/types';
import { WORKSPACE_ROOT } from './shared';

const KIT = path.join(WORKSPACE_ROOT, 'packages/theme-kit');
const OUTPUT = path.join(WORKSPACE_ROOT, 'artifacts/npm');
const STAGE = path.join(WORKSPACE_ROOT, 'artifacts/split');
const npmCli = process.env.npm_execpath;
const pkg = JSON.parse(await readFile(path.join(KIT, 'package.json'), 'utf8'));
const catalog = JSON.parse(await readFile(path.join(KIT, 'themes/catalog.json'), 'utf8'));
const libraries = ['arco', 'naive', 'vxe'] as const;
type Library = (typeof libraries)[number];

/** 只分发 CLI 与运行时依赖的模块，不带完整配方和开发用适配器。 */
async function stageRuntime(name: Library): Promise<void> {
  const root = path.join(STAGE, name);
  await cp(path.join(KIT, 'bin'), path.join(root, 'bin'), { recursive: true });
  await mkdir(path.join(root, 'dist/runtime'), { recursive: true });
  const files = (await readdir(path.join(KIT, 'dist'))).filter((file) =>
    /^(cli|config|runtime)\.(js|d\.ts)$|^categories-.*\.js$|^(types|categories|sync)\.d\.ts$/.test(file));
  for (const file of [...files, 'runtime/theme-runtime.d.ts']) {
    await copyFile(path.join(KIT, 'dist', file), path.join(root, 'dist', file));
  }
  await mkdir(path.join(root, 'themes'));
  const selected = { ...catalog };
  if (name === 'arco') {
    const { file } = catalog.arcoBase;
    assert.match(file, /^arco-base\.[a-f0-9]{12}\.css$/);
    await copyFile(path.join(KIT, 'themes', file), path.join(root, 'themes', file));
  } else {
    delete selected.arcoBase;
  }
  await writeFile(path.join(root, 'themes/catalog.json'), JSON.stringify(selected) + '\n');
}

/** 从同一份清单裁剪单库资源和可选的自有组件样式。 */
async function stageAssets(id: string): Promise<void> {
  assert.match(id, /^[a-z0-9-]+$/);
  const source = path.join(KIT, 'themes', id);
  const manifest: ThemeAssetManifest = JSON.parse(await readFile(path.join(source, 'manifest.json'), 'utf8'));
  assert.equal(manifest.id, id);
  assert.equal(manifest.packageVersion, pkg.version);
  for (const name of libraries) {
    const target = path.join(STAGE, name, 'themes', id);
    await mkdir(target);
    const selected: RuntimeThemeManifest = { ...manifest, assets: {}, assetHashes: {} };
    if (name !== 'arco') delete selected.arcoBase;
    for (const key of [ADAPTER_ASSETS[name], 'semantic'] as const) {
      const file = manifest.assets[key];
      assert.equal(path.basename(file), file);
      await copyFile(path.join(source, file), path.join(target, file));
      selected.assets[key] = file;
      selected.assetHashes[key] = manifest.assetHashes[key];
    }
    await writeFile(path.join(target, 'manifest.json'), JSON.stringify(selected) + '\n');
  }
}

/** 每个单库版均提供相同的配置入口、同步命令和运行时，可独立安装。 */
async function pack(name: Library): Promise<void> {
  assert(npmCli, '请通过 npm run pack:split 执行。');
  const root = path.join(STAGE, name);
  const label = { arco: 'Arco Design Vue', naive: 'Naive UI', vxe: 'VXETable' }[name];
  const meta = {
    name: `@jishuya-ui/theme-${name}`, version: pkg.version, type: 'module',
    description: label + ' 单库主题，内置命令行工具和浏览器运行时。',
    repository: pkg.repository, homepage: pkg.homepage, bugs: pkg.bugs, publishConfig: pkg.publishConfig,
    bin: pkg.bin, dependencies: pkg.dependencies, engines: pkg.engines,
    exports: { './runtime': pkg.exports['./runtime'], './config': pkg.exports['./config'] },
  };
  const guide = 'https://github.com/zd-Ethan/jishuya-theme-kit/blob/main/docs/USING-THEMES.md';
  const usage = {
    arco: '保留已有的 Arco 组件注册。',
    naive: '请先按[Naive UI 示例](' + guide + '#naive-ui)创建 `src/theme-runtime.ts` 并绑定 `NConfigProvider`。',
    vxe: '保留 VXETable / VXE PC UI 的基础样式。主题只调整颜色，表格尺寸和间距不变。',
  }[name];
  const readme = [
    '# ' + meta.name, '',
    `为 ${label} 项目提供 ${catalog.themes.length} 套主题，不包含其他组件库的主题文件。`, '',
    '```sh', 'npm install ' + meta.name, '```', '',
    '在项目根目录创建 `theme-kit.config.ts`，先选浅色和深色两套主题。', '',
    '```ts', `import { defineThemeKitConfig } from '${meta.name}/config';`, '',
    "export default defineThemeKitConfig({ themes: ['light', 'dark'] });", '```', '',
    '在同一目录同步主题。', '', '```sh', 'npx jishuya-theme-kit sync', '```', '',
    usage, '', '在浏览器端切换到深色主题。', '', '```ts',
    ...(name === 'naive'
      ? ["import { themeRuntime } from './theme-runtime';", '']
      : [`import { ThemeRuntime } from '${meta.name}/runtime';`, '',
        "const themeRuntime = new ThemeRuntime({ assetBaseUrl: '/generated-themes' });"]),
    "await themeRuntime.apply('dark');", '```', '',
    "要开放全部主题，将配置改为 `themes: 'all'`。升级或更改配置后，请重新同步并将 `public/generated-themes/` 随应用部署。", '',
    '[接入指南](' + guide + ') · [Vue 主题选择器](https://github.com/zd-Ethan/jishuya-theme-kit/tree/main/templates/theme-consumer)', '',
  ];
  await writeFile(path.join(root, 'README.md'), readme.join('\n'));
  await writeFile(path.join(root, 'package.json'), JSON.stringify(meta, null, 2) + '\n');
  execFileSync(process.execPath, [npmCli, 'pack', '--silent', '--ignore-scripts', '--pack-destination', OUTPUT],
    { cwd: root, stdio: 'inherit' });
}

assert.equal(catalog.packageVersion, pkg.version, '请先运行 npm run pack:theme-kit。');
await rm(STAGE, { recursive: true, force: true });
await mkdir(OUTPUT, { recursive: true });
for (const name of libraries) await stageRuntime(name);
for (let offset = 0; offset < catalog.themes.length; offset += 16) {
  await Promise.all(catalog.themes.slice(offset, offset + 16).map(({ id }: { id: string }) => stageAssets(id)));
}
for (const name of libraries) await pack(name);
