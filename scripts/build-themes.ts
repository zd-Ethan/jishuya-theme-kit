import { gzipSync } from 'node:zlib';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

import less from 'less';

import {
  createArcoComponentCss,
  createArcoLessVariables,
  createArcoVariablesLess,
} from '../packages/theme-kit/src/adapters/arco';
import { createNaiveThemeOverrides, createNaiveTokenReport } from '../packages/theme-kit/src/adapters/naive';
import { createSemanticCss } from '../packages/theme-kit/src/adapters/semantic';
import { createVxeColorsCss } from '../packages/theme-kit/src/adapters/vxe';
import { THEME_ARCHETYPES } from '../packages/theme-kit/src/archetypes';
import { allThemes, themeCatalog } from '../packages/theme-kit/src/presets';
import type { ThemeAssetManifest, ThemeRecipe } from '../packages/theme-kit/src/types';
import { readPackageVersion, sha256, WORKSPACE_ROOT } from './shared';

interface SizeEntry {
  themeId: string;
  cacheHit: boolean;
  compileMs: number;
  rawBytes: number;
  gzipBytes: number;
}

interface ThemeDiffEntry {
  themeId: string;
  archetype: string;
  changedRecipeKeys: Record<string, string[]>;
  adapterVariableCounts: {
    arco: number;
    naiveCommon: number;
    naiveComponents: number;
    vxeColors: number;
  };
}

const OUTPUT_ROOT = path.join(WORKSPACE_ROOT, 'public/generated-themes');
const ARCO_ROOT = path.join(WORKSPACE_ROOT, 'node_modules/@arco-design/web-vue');
const GENERATOR_INPUT_FILES = [
  'scripts/build-themes.ts',
  'packages/theme-kit/src/adapters/arco.ts',
  'packages/theme-kit/src/adapters/naive.ts',
  'packages/theme-kit/src/adapters/semantic.ts',
  'packages/theme-kit/src/adapters/vxe.ts',
  'packages/theme-kit/src/color.ts',
];

function resolveSelectedThemes(): ThemeRecipe[] {
  const whitelist = process.env.THEMES?.split(',').map((value) => value.trim()).filter(Boolean);
  if (!whitelist?.length) return allThemes;
  const selected = allThemes.filter((theme) => whitelist.includes(theme.id));
  const unknown = whitelist.filter((id) => !selected.some((theme) => theme.id === id));
  if (unknown.length) throw new Error(`未知主题白名单：${unknown.join(', ')}`);
  return selected;
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

async function calculateAssetSize(directory: string, files: string[]): Promise<[number, number]> {
  const contents = await Promise.all(files.map((file) => readFile(path.join(directory, file))));
  return [
    contents.reduce((total, content) => total + content.byteLength, 0),
    contents.reduce((total, content) => total + gzipSync(content).byteLength, 0),
  ];
}

async function compileArcoCss(theme: ThemeRecipe): Promise<string> {
  const source = `@import "@arco-design/web-vue/es/index.less";`;
  const result = await less.render(source, {
    filename: path.join(WORKSPACE_ROOT, `generated/${theme.id}.less`),
    javascriptEnabled: true,
    paths: [path.join(WORKSPACE_ROOT, 'node_modules'), ARCO_ROOT],
    modifyVars: createArcoLessVariables(theme),
  });
  return `${result.css}\n${createArcoComponentCss(theme)}`;
}

function collectChangedKeys(
  current: Record<string, unknown>,
  baseline: Record<string, unknown>,
): string[] {
  return Object.keys(current).filter((key) => current[key] !== baseline[key]);
}

function createThemeDiffEntry(theme: ThemeRecipe): ThemeDiffEntry {
  const archetype = THEME_ARCHETYPES[theme.archetype];
  const naive = createNaiveThemeOverrides(theme);
  return {
    themeId: theme.id,
    archetype: theme.archetype,
    changedRecipeKeys: {
      typography: collectChangedKeys(theme.typography, archetype.typography),
      shape: collectChangedKeys(theme.shape, archetype.shape),
      density: collectChangedKeys(theme.density, archetype.density),
      elevation: collectChangedKeys(theme.elevation, archetype.elevation),
      components: collectChangedKeys(theme.components, archetype.components),
    },
    adapterVariableCounts: {
      arco: Object.keys(createArcoLessVariables(theme)).length,
      naiveCommon: Object.keys(naive.common ?? {}).length,
      naiveComponents: Object.keys(naive).filter((key) => key !== 'common').length,
      vxeColors: createVxeColorsCss(theme).split('\n').filter((line) => line.includes('--vxe-')).length,
    },
  };
}

/** 计算会影响主题产物内容的生成逻辑哈希。 */
async function calculateGeneratorHash(): Promise<string> {
  const inputs = await Promise.all(
    GENERATOR_INPUT_FILES.map(async (file) => ({
      file,
      content: await readFile(path.join(WORKSPACE_ROOT, file), 'utf8'),
    })),
  );
  return sha256(JSON.stringify(inputs));
}

function createNaiveModule(theme: ThemeRecipe): string {
  const overrides = JSON.stringify(createNaiveThemeOverrides(theme), null, 2);
  return `const themeOverrides = ${overrides};\nexport const appearance = '${theme.appearance}';\nexport { themeOverrides };\nexport default themeOverrides;\n`;
}

async function buildTheme(
  theme: ThemeRecipe,
  versions: Record<string, string>,
  generatorHash: string,
): Promise<SizeEntry> {
  const outputDirectory = path.join(OUTPUT_ROOT, theme.id);
  const recipeHash = sha256(JSON.stringify({ theme, versions, generatorHash }));
  const manifestPath = path.join(outputDirectory, 'manifest.json');
  const requiredFiles = [
    'semantic.css',
    'arco.css',
    'arco-vars.less',
    'naive-overrides.mjs',
    'naive-overrides.json',
    'naive-token-report.json',
    'vxe-colors.css',
    'manifest.json',
  ];
  const startedAt = performance.now();

  if (await fileExists(manifestPath)) {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as ThemeAssetManifest;
    const complete = await Promise.all(requiredFiles.map((file) => fileExists(path.join(outputDirectory, file))));
    if (manifest.schemaVersion === 2 && manifest.recipeHash === recipeHash && complete.every(Boolean)) {
      const [rawBytes, gzipBytes] = await calculateAssetSize(outputDirectory, requiredFiles);
      return { themeId: theme.id, cacheHit: true, compileMs: 0, rawBytes, gzipBytes };
    }
  }

  await mkdir(outputDirectory, { recursive: true });
  const arcoCss = await compileArcoCss(theme);
  const assetContents = {
    semantic: createSemanticCss(theme),
    arco: arcoCss,
    arcoVariables: createArcoVariablesLess(theme),
    naive: createNaiveModule(theme),
    naiveJson: `${JSON.stringify(
      { appearance: theme.appearance, overrides: createNaiveThemeOverrides(theme) },
      null,
      2,
    )}\n`,
    naiveReport: `${JSON.stringify(createNaiveTokenReport(theme), null, 2)}\n`,
    vxe: createVxeColorsCss(theme),
  };
  const assetHashes = {
    semantic: sha256(assetContents.semantic),
    arco: sha256(assetContents.arco),
    arcoVariables: sha256(assetContents.arcoVariables),
    naive: sha256(assetContents.naive),
    naiveJson: sha256(assetContents.naiveJson),
    naiveReport: sha256(assetContents.naiveReport),
    vxe: sha256(assetContents.vxe),
  };
  const manifest: ThemeAssetManifest = {
    schemaVersion: 2,
    recipeHash,
    packageVersion: versions.themeKit,
    resourceVersion: `${versions.themeKit}-${recipeHash.slice(0, 12)}`,
    generatedAt: new Date().toISOString(),
    id: theme.id,
    name: theme.name,
    shortName: theme.shortName,
    description: theme.description,
    source: theme.source,
    appearance: theme.appearance,
    archetype: theme.archetype,
    tags: theme.tags,
    swatches: theme.swatches,
    assets: {
      semantic: 'semantic.css',
      arco: 'arco.css',
      arcoVariables: 'arco-vars.less',
      naive: 'naive-overrides.mjs',
      naiveJson: 'naive-overrides.json',
      naiveReport: 'naive-token-report.json',
      vxe: 'vxe-colors.css',
    },
    assetHashes,
    compatibility: theme.compatibility,
  };

  await Promise.all([
    writeFile(path.join(outputDirectory, 'semantic.css'), assetContents.semantic, 'utf8'),
    writeFile(path.join(outputDirectory, 'arco.css'), assetContents.arco, 'utf8'),
    writeFile(path.join(outputDirectory, 'arco-vars.less'), assetContents.arcoVariables, 'utf8'),
    writeFile(path.join(outputDirectory, 'naive-overrides.mjs'), assetContents.naive, 'utf8'),
    writeFile(path.join(outputDirectory, 'naive-overrides.json'), assetContents.naiveJson, 'utf8'),
    writeFile(path.join(outputDirectory, 'naive-token-report.json'), assetContents.naiveReport, 'utf8'),
    writeFile(path.join(outputDirectory, 'vxe-colors.css'), assetContents.vxe, 'utf8'),
    writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8'),
  ]);

  const [rawBytes, gzipBytes] = await calculateAssetSize(outputDirectory, requiredFiles);
  return {
    themeId: theme.id,
    cacheHit: false,
    compileMs: Math.round(performance.now() - startedAt),
    rawBytes,
    gzipBytes,
  };
}

async function main(): Promise<void> {
  const selectedThemes = resolveSelectedThemes();
  const generatorHash = await calculateGeneratorHash();
  const versions = {
    arco: await readPackageVersion(ARCO_ROOT),
    themeKit: await readPackageVersion(path.join(WORKSPACE_ROOT, 'packages/theme-kit')),
    naive: await readPackageVersion(path.join(WORKSPACE_ROOT, 'node_modules/naive-ui')),
    vxePcUi: await readPackageVersion(path.join(WORKSPACE_ROOT, 'node_modules/vxe-pc-ui')),
    vxeTable: await readPackageVersion(path.join(WORKSPACE_ROOT, 'node_modules/vxe-table')),
  };
  await mkdir(OUTPUT_ROOT, { recursive: true });

  const sizeEntries: SizeEntry[] = [];
  for (const theme of selectedThemes) {
    const entry = await buildTheme(theme, versions, generatorHash);
    sizeEntries.push(entry);
    console.log(
      `${entry.cacheHit ? '缓存' : '生成'} ${theme.id}: ${entry.gzipBytes.toLocaleString()} bytes gzip`,
    );
  }

  await Promise.all([
    writeFile(
      path.join(OUTPUT_ROOT, 'catalog.json'),
      `${JSON.stringify({ schemaVersion: 1, themes: themeCatalog }, null, 2)}\n`,
      'utf8',
    ),
    mkdir(path.join(WORKSPACE_ROOT, 'generated'), { recursive: true }).then(() =>
      Promise.all([
        writeFile(
          path.join(WORKSPACE_ROOT, 'generated/theme-size-report.json'),
          `${JSON.stringify({ generatedAt: new Date().toISOString(), entries: sizeEntries }, null, 2)}\n`,
          'utf8',
        ),
        writeFile(
          path.join(WORKSPACE_ROOT, 'generated/theme-diff-report.json'),
          `${JSON.stringify(
            {
              generatedAt: new Date().toISOString(),
              entries: allThemes.map(createThemeDiffEntry),
              archetypeImpact: Object.fromEntries(
                Object.keys(THEME_ARCHETYPES).map((archetype) => [
                  archetype,
                  allThemes.filter((theme) => theme.archetype === archetype).map((theme) => theme.id),
                ]),
              ),
            },
            null,
            2,
          )}\n`,
          'utf8',
        ),
      ]),
    ),
  ]);
}

await main();
