import { createHash } from 'node:crypto';
import { access, copyFile, lstat, mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { tsImport } from 'tsx/esm/api';

import { getThemeCategories, isThemeCategoryId, isThemeTagId } from './categories';
import { ADAPTER_ASSETS, type ThemeKitConfig } from './config';
import type { RuntimeThemeManifest, ThemeAssetManifest, ThemeCatalogItem } from './types';

const CONFIG_FILE_NAMES = [
  'theme-kit.config.ts',
  'theme-kit.config.mts',
  'theme-kit.config.cts',
  'theme-kit.config.mjs',
  'theme-kit.config.js',
  'theme-kit.config.cjs',
  'theme-kit.config.json',
] as const;
const PACKAGE_ROOT = path.resolve(import.meta.dirname, '..');
const PACKAGED_THEME_ROOT = path.join(PACKAGE_ROOT, 'themes');
const VALIDATION_BATCH_SIZE = 16;
const THEME_ID_PATTERN = /^[a-z0-9-]+$/;
const THEME_ASSET_KEYS = [
  'semantic',
  'arco',
  'arcoVariables',
  'naive',
  'naiveJson',
  'naiveReport',
  'vxe',
] as const satisfies readonly (keyof ThemeAssetManifest['assets'])[];

interface PackagedThemeCatalogEntry extends ThemeCatalogItem {
  resourceVersion: string;
}

interface PackagedThemeCatalog {
  arcoBase?: ThemeAssetManifest['arcoBase'];
  schemaVersion: 1;
  packageName: '@jishuya-ui/theme-kit';
  packageVersion: string;
  generatedAt: string;
  themes: PackagedThemeCatalogEntry[];
}

interface SyncedThemeCatalog extends PackagedThemeCatalog {
  assetBaseUrl: string;
  syncedAt: string;
}

export interface SyncThemeOptions {
  configPath?: string;
  cwd?: string;
  dryRun?: boolean;
}

export interface SyncThemeResult {
  assetBaseUrl: string;
  outputDirectory: string;
  packageVersion: string;
  themeIds: string[];
}

function isPathInside(parent: string, target: string): boolean {
  const relativePath = path.relative(parent, target);
  return relativePath !== '' && !relativePath.startsWith('..') && !path.isAbsolute(relativePath);
}

function ensureSafeRelativePath(value: string, label: string): void {
  if (
    !value ||
    path.isAbsolute(value) ||
    value !== path.basename(value) ||
    value.includes('\\') ||
    value.split('/').includes('..')
  ) {
    throw new Error(`${label} 不是安全的相对路径：${value}`);
  }
}

/** 校验独立主题、分类与全量模式的组合，避免无效选择改写已有资源。 */
function validateConfig(value: unknown): asserts value is ThemeKitConfig {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Theme Kit 配置必须是对象。');
  }

  const config = value as Partial<ThemeKitConfig>;
  if (config.adapters !== undefined && (
    !Array.isArray(config.adapters) || !config.adapters.length ||
    config.adapters.some((name) => typeof name !== 'string' || !Object.hasOwn(ADAPTER_ASSETS, name))
  )) throw new Error('adapters 必须是非空数组，可选 arco、naive、vxe、semantic。');
  if (config.themes === 'all' && (config.categories !== undefined || config.include !== undefined)) {
    throw new Error("themes: 'all' 不能与 categories 或 include 同时使用。");
  }
  for (const key of ['themes', 'categories', 'include'] as const) {
    const ids = config[key];
    if (ids === undefined || (key === 'themes' && ids === 'all')) continue;
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string' || !id.trim())) {
      throw new Error(`${key} 必须是由非空 ID 组成的数组。`);
    }
  }
  if (!config.themes?.length && !config.categories?.length && !config.include?.length) {
    throw new Error('主题选择需提供有效的 themes、categories 或 include。');
  }
  for (const category of config.categories ?? []) {
    if (!isThemeCategoryId(category)) throw new Error(`配置包含未知分类：${category}`);
  }
  if (
    config.outputDir !== undefined &&
    (typeof config.outputDir !== 'string' || !config.outputDir.trim())
  ) {
    throw new Error('outputDir 必须是非空字符串。');
  }
  if (
    config.publicBaseUrl !== undefined &&
    (typeof config.publicBaseUrl !== 'string' || !config.publicBaseUrl.trim())
  ) {
    throw new Error('publicBaseUrl 必须是非空字符串。');
  }
}

async function resolveConfigPath(projectRoot: string, configuredPath?: string): Promise<string> {
  if (configuredPath) {
    const resolvedPath = path.resolve(projectRoot, configuredPath);
    await access(resolvedPath);
    return resolvedPath;
  }

  for (const fileName of CONFIG_FILE_NAMES) {
    const candidatePath = path.join(projectRoot, fileName);
    try {
      await access(candidatePath);
      return candidatePath;
    } catch {
      // 继续检查下一种受支持的配置文件名。
    }
  }

  throw new Error(`没有找到 Theme Kit 配置文件。支持：${CONFIG_FILE_NAMES.join(', ')}`);
}

async function loadConfig(configPath: string): Promise<ThemeKitConfig> {
  let config: unknown;
  if (path.extname(configPath) === '.json') {
    config = JSON.parse(await readFile(configPath, 'utf8'));
  } else {
    const configUrl = pathToFileURL(configPath).href;
    const module = /\.[cm]?ts$/.test(configPath)
      ? await tsImport(configUrl, import.meta.url)
      : await import(configUrl);
    config = module.default ?? module;
  }
  validateConfig(config);
  return config;
}

/** 在选择资源前检查包内目录，确保外观与标签可用于分类。 */
async function readPackagedCatalog(): Promise<PackagedThemeCatalog> {
  const catalog = JSON.parse(
    await readFile(path.join(PACKAGED_THEME_ROOT, 'catalog.json'), 'utf8'),
  ) as Partial<PackagedThemeCatalog>;
  if (
    catalog.schemaVersion !== 1 ||
    catalog.packageName !== '@jishuya-ui/theme-kit' ||
    typeof catalog.packageVersion !== 'string' ||
    !Array.isArray(catalog.themes)
  ) {
    throw new Error('npm 包中的主题目录格式无效。');
  }
  for (const theme of catalog.themes) {
    if (typeof theme.id !== 'string' || !THEME_ID_PATTERN.test(theme.id) || typeof theme.resourceVersion !== 'string') {
      throw new Error(`npm 包中的主题目录项无效：${theme.id ?? 'unknown'}`);
    }
    if (theme.appearance !== 'light' && theme.appearance !== 'dark') {
      throw new Error(`${theme.id}: npm 包中的主题外观无效。`);
    }
    if (!Array.isArray(theme.tags) || theme.tags.some((tag) => typeof tag !== 'string' || !isThemeTagId(tag))) {
      throw new Error(`${theme.id}: npm 包中的主题标签无效。`);
    }
  }
  if (new Set(catalog.themes.map((theme) => theme.id)).size !== catalog.themes.length) {
    throw new Error('npm 包中的主题目录包含重复 ID。');
  }
  return catalog as PackagedThemeCatalog;
}

/** 仅按 ID 时保留配置顺序。按分类时取分类与显式 ID 的并集，按目录顺序输出。 */
function resolveSelectedThemes(
  config: ThemeKitConfig,
  catalog: PackagedThemeCatalog,
): PackagedThemeCatalogEntry[] {
  if (config.themes === 'all') return catalog.themes;
  const categories = new Set(config.categories);
  const explicitIds = new Set([...(config.themes ?? []), ...(config.include ?? [])]);
  const themeMap = new Map(catalog.themes.map((theme) => [theme.id, theme]));
  const unknownIds = [...explicitIds].filter((themeId) => !themeMap.has(themeId));
  if (unknownIds.length > 0) {
    throw new Error(`配置包含未知主题：${unknownIds.join(', ')}`);
  }
  if (!categories.size) return [...explicitIds].map((themeId) => themeMap.get(themeId)!);
  return catalog.themes.filter(({ id, appearance, tags }) =>
    explicitIds.has(id) || getThemeCategories(appearance, tags).some((category) => categories.has(category)),
  );
}

function resolveAssetBaseUrl(config: ThemeKitConfig, projectRoot: string, outputRoot: string): string {
  const configuredUrl = config.publicBaseUrl?.trim();
  if (configuredUrl) return configuredUrl === '/' ? '/' : configuredUrl.replace(/\/$/, '');

  const publicRoot = path.join(projectRoot, 'public');
  if (!isPathInside(publicRoot, outputRoot)) {
    throw new Error('outputDir 不在 public 内时必须显式配置 publicBaseUrl。');
  }
  return `/${path.relative(publicRoot, outputRoot).replaceAll('\\', '/')}`;
}

function sha256(content: Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

type AssetKey = keyof ThemeAssetManifest['assets'];

/** 单库版内置本库和可选语义样式，完整版兼容原有的全量同步配置。 */
async function resolveAssetKeys(config: ThemeKitConfig, version: string): Promise<readonly AssetKey[]> {
  const pkg = JSON.parse(await readFile(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'));
  if (pkg.version !== version) throw new Error('主题目录与 CLI 版本不一致，请重新安装。');
  const library = (['arco', 'naive', 'vxe'] as const).find((name) => pkg.name === '@jishuya-ui/theme-' + name);
  if (!library && pkg.name !== '@jishuya-ui/theme-kit') throw new Error('无法识别主题包。');
  if (!config.adapters) return library ? [ADAPTER_ASSETS[library]] : THEME_ASSET_KEYS;
  if (library && config.adapters.some((name) => name !== library && name !== 'semantic')) {
    throw new Error(pkg.name + ' 不包含所选组件库，请使用完整版 @jishuya-ui/theme-kit。');
  }
  return [...new Set(config.adapters)].map((name) => ADAPTER_ASSETS[name]);
}

/** 共享样式只能指向资源根目录中同一哈希的构建产物。 */
function isArcoBase(base: ThemeAssetManifest['arcoBase']): base is NonNullable<ThemeAssetManifest['arcoBase']> {
  return !!base && typeof base.hash === 'string' && /^[a-f0-9]{64}$/.test(base.hash)
    && base.file === 'arco-base.' + base.hash.slice(0, 12) + '.css';
}

/** 只校验选中的资源，部署清单和文件使用相同的选择结果。 */
async function validateThemeAssets(
  theme: PackagedThemeCatalogEntry,
  catalog: PackagedThemeCatalog,
  assetKeys: readonly AssetKey[],
): Promise<RuntimeThemeManifest> {
  const themeRoot = path.join(PACKAGED_THEME_ROOT, theme.id);
  const manifest = JSON.parse(
    await readFile(path.join(themeRoot, 'manifest.json'), 'utf8'),
  ) as RuntimeThemeManifest;
  if (
    manifest.schemaVersion !== 2 ||
    manifest.id !== theme.id ||
    !manifest.assets ||
    !manifest.assetHashes
  ) {
    throw new Error(`${theme.id}: 主题清单与目录不一致。`);
  }
  if (
    manifest.packageVersion !== catalog.packageVersion ||
    manifest.resourceVersion !== theme.resourceVersion
  ) {
    throw new Error(`${theme.id}: 主题资源版本与 npm 包不一致。`);
  }

  const selected: RuntimeThemeManifest = { ...manifest, assets: {}, assetHashes: {} };
  if (!assetKeys.includes('arco')) delete selected.arcoBase;
  else if (!isArcoBase(manifest.arcoBase) || manifest.arcoBase.hash !== catalog.arcoBase?.hash) {
    throw new Error(theme.id + ': Arco 共享样式与目录不一致。');
  }
  for (const assetKey of assetKeys) {
    const assetFile = manifest.assets[assetKey];
    const expectedHash = manifest.assetHashes[assetKey];
    if (typeof assetFile !== 'string' || !/^[a-f0-9]{64}$/.test(expectedHash ?? '')) {
      throw new Error(`${theme.id}: ${assetKey} 资源清单无效。`);
    }
    ensureSafeRelativePath(assetFile, `${theme.id}: ${assetKey}`);
    const content = await readFile(path.join(themeRoot, assetFile));
    if (sha256(content) !== expectedHash) {
      throw new Error(`${theme.id}: ${assetKey} 资源哈希不一致。`);
    }
    selected.assets[assetKey] = assetFile;
    selected.assetHashes[assetKey] = expectedHash!;
  }
  return selected;
}

/** 禁止写入或清理通过符号链接指向的其他目录。 */
async function checkTarget(target: string, directory = false): Promise<void> {
  const stat = await lstat(target).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (stat?.isSymbolicLink()) throw new Error(`同步目标不能是符号链接：${target}`);
  if (stat && (directory ? !stat.isDirectory() : !stat.isFile())) {
    throw new Error(`同步目标类型不正确：${target}`);
  }
}

/** 预检旧清单，只记录由上次同步生成且已停用的文件。 */
async function planCleanup(directory: string, id: string, keep: Set<string>): Promise<string[]> {
  const file = path.join(directory, 'manifest.json');
  const previous = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (previous === undefined) return [];
  let manifest: RuntimeThemeManifest;
  try {
    manifest = JSON.parse(previous);
  } catch {
    throw new Error(`旧主题清单损坏，请检查 ${file}`);
  }
  if (manifest?.id !== id || manifest.schemaVersion !== 2 || !manifest.assets || !manifest.assetHashes) {
    throw new Error(`旧主题清单无效，请检查 ${file}`);
  }
  const files: string[] = [];
  for (const key of THEME_ASSET_KEYS) {
    const name = manifest.assets?.[key];
    const digest = manifest.assetHashes?.[key];
    if (!name || !digest || keep.has(name)) continue;
    if (!/^(arco|arco-vars|semantic|naive-overrides|naive-token-report|vxe-colors)\.[a-f0-9]{12}\.(css|json|mjs|less)$/.test(name)) continue;
    if (name.split('.')[1] !== digest.slice(0, 12)) continue;
    const target = path.join(directory, name);
    await checkTarget(target);
    files.push(target);
  }
  if (!keep.size) files.push(file);
  return files;
}

/** 只清理本工具管理的已知主题。 */
async function readPreviousCatalog(outputRoot: string): Promise<SyncedThemeCatalog | undefined> {
  const previous = await readFile(path.join(outputRoot, 'catalog.json'), 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (previous === undefined) return;
  const catalog = JSON.parse(previous) as SyncedThemeCatalog;
  if (catalog.packageName === '@jishuya-ui/theme-kit' && Array.isArray(catalog.themes)) return catalog;
}

/**
 * 按业务项目配置同步 npm 包内的主题资源。
 * @param options 项目目录、配置文件路径和只检查不写入开关。
 */
export async function syncThemes(options: SyncThemeOptions = {}): Promise<SyncThemeResult> {
  const projectRoot = path.resolve(options.cwd ?? process.cwd());
  const configPath = await resolveConfigPath(projectRoot, options.configPath);
  const config = await loadConfig(configPath);
  const catalog = await readPackagedCatalog();
  const selectedThemes = resolveSelectedThemes(config, catalog);
  const outputRoot = path.resolve(projectRoot, config.outputDir?.trim() || 'public/generated-themes');
  if (!isPathInside(projectRoot, outputRoot)) {
    throw new Error('outputDir 必须是业务项目内部的子目录。');
  }
  const assetBaseUrl = resolveAssetBaseUrl(config, projectRoot, outputRoot);
  const assetKeys = await resolveAssetKeys(config, catalog.packageVersion);
  const manifests: RuntimeThemeManifest[] = [];
  const arcoBase = assetKeys.includes('arco') ? catalog.arcoBase : undefined;
  if (assetKeys.includes('arco')) {
    if (!isArcoBase(arcoBase)) throw new Error('Arco 共享样式清单无效。');
    const css = await readFile(path.join(PACKAGED_THEME_ROOT, arcoBase.file));
    if (sha256(css) !== arcoBase.hash) throw new Error('Arco 共享样式哈希不一致。');
  }

  // 全量同步时限制并发读取的样式文件数量，所有批次通过后才触碰目标目录。
  for (let offset = 0; offset < selectedThemes.length; offset += VALIDATION_BATCH_SIZE) {
    const batch = selectedThemes.slice(offset, offset + VALIDATION_BATCH_SIZE);
    manifests.push(...await Promise.all(batch.map((theme) => validateThemeAssets(theme, catalog, assetKeys))));
  }
  const result: SyncThemeResult = {
    assetBaseUrl,
    outputDirectory: outputRoot,
    packageVersion: catalog.packageVersion,
    themeIds: selectedThemes.map((theme) => theme.id),
  };
  let current = projectRoot;
  for (const part of path.relative(projectRoot, outputRoot).split(path.sep)) {
    current = path.join(current, part);
    await checkTarget(current, true);
  }
  await checkTarget(path.join(outputRoot, 'catalog.json'));
  const previousCatalog = await readPreviousCatalog(outputRoot);
  const previous = new Set(previousCatalog?.themes.map(({ id }) => id));
  if (arcoBase) await checkTarget(path.join(outputRoot, arcoBase.file));
  const oldBase = previousCatalog?.arcoBase;
  const staleBase = isArcoBase(oldBase) && oldBase.file !== arcoBase?.file
    ? path.join(outputRoot, oldBase.file) : undefined;
  if (staleBase) await checkTarget(staleBase);
  const selected = new Map(manifests.map((manifest) => [manifest.id, manifest]));
  const affected = catalog.themes.filter(({ id }) => previous.has(id) || selected.has(id));
  const cleanup = new Map<string, string[]>();
  // 先预检全部路径和旧清单，避免后面某个主题损坏导致前面的主题被误删。
  for (let offset = 0; offset < affected.length; offset += VALIDATION_BATCH_SIZE) {
    await Promise.all(affected.slice(offset, offset + VALIDATION_BATCH_SIZE).map(async ({ id }) => {
      const directory = path.join(outputRoot, id);
      await checkTarget(directory, true);
      await checkTarget(path.join(directory, 'manifest.json'));
      const keep = new Set(Object.values(selected.get(id)?.assets ?? {}));
      for (const name of keep) await checkTarget(path.join(directory, name));
      if (previous.has(id)) cleanup.set(id, await planCleanup(directory, id, keep));
    }));
  }
  if (options.dryRun) return result;
  await mkdir(outputRoot, { recursive: true });
  if (arcoBase) await copyFile(path.join(PACKAGED_THEME_ROOT, arcoBase.file), path.join(outputRoot, arcoBase.file));
  for (let offset = 0; offset < manifests.length; offset += VALIDATION_BATCH_SIZE) {
    await Promise.all(manifests.slice(offset, offset + VALIDATION_BATCH_SIZE).map(async (manifest) => {
      const directory = path.join(outputRoot, manifest.id);
      await mkdir(directory, { recursive: true });
      const target = path.join(directory, 'manifest.json');
      for (const key of assetKeys) {
        const name = manifest.assets[key]!;
        await copyFile(path.join(PACKAGED_THEME_ROOT, manifest.id, name), path.join(directory, name));
      }
      await writeFile(target, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    }));
  }

  const outputCatalog: SyncedThemeCatalog = {
    ...catalog,
    arcoBase,
    assetBaseUrl,
    syncedAt: new Date().toISOString(),
    themes: selectedThemes,
  };
  await writeFile(
    path.join(outputRoot, 'catalog.json'),
    `${JSON.stringify(outputCatalog, null, 2)}\n`,
    'utf8',
  );
  // 新目录生效后，再移除过期文件及不再使用的空目录。
  if (staleBase) await rm(staleBase, { force: true });
  for (const [id, files] of cleanup) {
    for (const file of files) await rm(file, { force: true });
    if (files.length && !selected.has(id)) {
      await rmdir(path.join(outputRoot, id)).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOTEMPTY') throw error;
      });
    }
  }
  return result;
}
