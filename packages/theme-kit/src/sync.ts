import { createHash } from 'node:crypto';
import { access, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { tsImport } from 'tsx/esm/api';

import { getThemeCategories, isThemeCategoryId, isThemeTagId } from './categories';
import type { ThemeKitConfig } from './config';
import type { ThemeAssetManifest, ThemeCatalogItem } from './types';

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

/** 校验包内主题清单与全部资源，避免复制残缺或被篡改的主题目录。 */
async function validateThemeAssets(
  theme: PackagedThemeCatalogEntry,
  packageVersion: string,
): Promise<void> {
  const themeRoot = path.join(PACKAGED_THEME_ROOT, theme.id);
  const manifest = JSON.parse(
    await readFile(path.join(themeRoot, 'manifest.json'), 'utf8'),
  ) as Partial<ThemeAssetManifest>;
  if (
    manifest.schemaVersion !== 2 ||
    manifest.id !== theme.id ||
    !manifest.assets ||
    !manifest.assetHashes
  ) {
    throw new Error(`${theme.id}: 主题清单与目录不一致。`);
  }
  if (
    manifest.packageVersion !== packageVersion ||
    manifest.resourceVersion !== theme.resourceVersion
  ) {
    throw new Error(`${theme.id}: 主题资源版本与 npm 包不一致。`);
  }

  for (const assetKey of THEME_ASSET_KEYS) {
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
  }
}

async function readPreviousThemeIds(outputRoot: string): Promise<string[]> {
  try {
    const catalog = JSON.parse(
      await readFile(path.join(outputRoot, 'catalog.json'), 'utf8'),
    ) as Partial<SyncedThemeCatalog>;
    if (catalog.packageName !== '@jishuya-ui/theme-kit' || !Array.isArray(catalog.themes)) return [];
    return catalog.themes.map((theme) => theme.id).filter((themeId): themeId is string => !!themeId);
  } catch {
    return [];
  }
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

  // 全量同步时限制并发读取的样式文件数量，所有批次通过后才触碰目标目录。
  for (let offset = 0; offset < selectedThemes.length; offset += VALIDATION_BATCH_SIZE) {
    const batch = selectedThemes.slice(offset, offset + VALIDATION_BATCH_SIZE);
    await Promise.all(batch.map((theme) => validateThemeAssets(theme, catalog.packageVersion)));
  }
  const result: SyncThemeResult = {
    assetBaseUrl,
    outputDirectory: outputRoot,
    packageVersion: catalog.packageVersion,
    themeIds: selectedThemes.map((theme) => theme.id),
  };
  if (options.dryRun) return result;

  await mkdir(outputRoot, { recursive: true });
  const knownThemeIds = new Set(catalog.themes.map((theme) => theme.id));
  const selectedThemeIds = new Set(result.themeIds);
  const previousThemeIds = await readPreviousThemeIds(outputRoot);
  for (const themeId of previousThemeIds) {
    if (knownThemeIds.has(themeId) && !selectedThemeIds.has(themeId)) {
      await rm(path.join(outputRoot, themeId), { recursive: true, force: true });
    }
  }
  for (const theme of selectedThemes) {
    const targetDirectory = path.join(outputRoot, theme.id);
    await rm(targetDirectory, { recursive: true, force: true });
    await cp(path.join(PACKAGED_THEME_ROOT, theme.id), targetDirectory, { recursive: true });
  }

  const outputCatalog: SyncedThemeCatalog = {
    ...catalog,
    assetBaseUrl,
    syncedAt: new Date().toISOString(),
    themes: selectedThemes,
  };
  await writeFile(
    path.join(outputRoot, 'catalog.json'),
    `${JSON.stringify(outputCatalog, null, 2)}\n`,
    'utf8',
  );
  return result;
}
