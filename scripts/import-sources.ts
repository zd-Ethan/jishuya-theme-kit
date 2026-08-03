import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

import YAML from 'yaml';

import { readText, sha256, WORKSPACE_ROOT } from './shared';

type SourceFormat = 'yaml-frontmatter' | 'invalid-yaml-frontmatter' | 'markdown-sections';

interface SourceManifestEntry {
  id: string;
  kind: 'clip-css' | 'awesome-design-md';
  sourcePath: string;
  sourceHash: string;
  importedAt: string;
  normalizedFile: string;
}

interface SourceManifest {
  schemaVersion: number;
  entries: SourceManifestEntry[];
}

interface NormalizedSourceFacts {
  sourceFormat: SourceFormat;
  name: string;
  description: string;
  colors: Record<string, string>;
  fontFamilies: string[];
  fontSizes: number[];
  fontWeights: number[];
  lineHeights: number[];
  radii: number[];
  shadows: string[];
}

interface InspiredRecipeInput {
  id: string;
  sourceKey: string;
  sourcePath: string;
  sourceHash: string;
  colors: Record<string, string>;
  fontFamilies: string[];
  fontWeights: number[];
  lineHeights: number[];
  radii: number[];
}

const MANIFEST_PATH = path.join(WORKSPACE_ROOT, 'sources/source-manifest.json');
const NORMALIZED_DIRECTORY = path.join(WORKSPACE_ROOT, 'sources/normalized');

/** 读取命令行指定的 awesome-design-md 根目录。 */
function resolveSourceDirectory(): string {
  const sourceIndex = process.argv.indexOf('--source');
  const sourceArgument = sourceIndex >= 0 ? process.argv[sourceIndex + 1] : undefined;
  if (!sourceArgument) {
    throw new Error('缺少 --source，请指定 awesome-design-md 或其 design-md 目录。');
  }

  const sourceRoot = path.resolve(sourceArgument);
  return path.basename(sourceRoot).toLocaleLowerCase() === 'design-md'
    ? sourceRoot
    : path.join(sourceRoot, 'design-md');
}

function normalizeFactKey(value: string): string {
  return value
    .replaceAll(/[`*_()]/g, '')
    .trim()
    .toLocaleLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '')
    .slice(0, 64);
}

function appendUnique<T>(target: T[], values: T[]): void {
  for (const value of values) {
    if (!target.includes(value)) target.push(value);
  }
}

function parsePixelValues(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (typeof value !== 'string') return [];
  return [...value.matchAll(/([0-9]+(?:\.[0-9]+)?)px/gi)].map((match) => Number(match[1]));
}

function readFrontmatter(source: string): { body: string; parsed: Record<string, unknown> | null } {
  if (!source.startsWith('---')) return { body: source, parsed: null };
  const closingIndex = source.indexOf('\n---', 3);
  if (closingIndex < 0) return { body: source, parsed: null };

  const frontmatter = source.slice(4, closingIndex);
  try {
    return {
      body: source.slice(closingIndex + 4),
      parsed: YAML.parse(frontmatter) as Record<string, unknown>,
    };
  } catch {
    return { body: source.slice(closingIndex + 4), parsed: null };
  }
}

function extractFrontmatterText(source: string): string {
  if (!source.startsWith('---')) return '';
  const closingIndex = source.indexOf('\n---', 3);
  return closingIndex < 0 ? '' : source.slice(4, closingIndex);
}

function flattenObject(
  value: unknown,
  visitor: (keyPath: string[], leaf: unknown) => void,
  keyPath: string[] = [],
): void {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    visitor(keyPath, value);
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    flattenObject(child, visitor, [...keyPath, key]);
  }
}

function extractNamedColors(source: string): Record<string, string> {
  const colors: Record<string, string> = {};
  const patterns = [
    /^\s*(?:[-*]\s*)?(?:\*\*)?([\w][\w /&+-]{0,62}?)(?:\*\*)?\s*(?:\([^)]*\))?\s*[:=-]\s*[`"']?(#[0-9a-f]{3,8})/gim,
    /^\s*(?:[-*]\s*)?\*\*([^*]{1,64})\*\*\s*\(`?(#[0-9a-f]{3,8})`?\)/gim,
  ];

  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const key = normalizeFactKey(match[1] ?? '');
      const color = match[2]?.toLocaleLowerCase();
      if (key && color && !colors[key]) colors[key] = color;
    }
  }

  let anonymousIndex = 1;
  for (const match of source.matchAll(/#[0-9a-f]{6}\b/gi)) {
    const color = match[0].toLocaleLowerCase();
    if (Object.values(colors).includes(color)) continue;
    colors[`color-${anonymousIndex}`] = color;
    anonymousIndex += 1;
  }
  return colors;
}

function extractFallbackName(sourceKey: string, body: string): string {
  const heading = body.match(/^#\s+(?:Design System Inspired by\s+)?(.+)$/m)?.[1]?.trim();
  return heading || sourceKey;
}

function extractFallbackDescription(body: string): string {
  const paragraphs = body
    .replaceAll(/^#{1,6}\s+.+$/gm, '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replaceAll(/\s+/g, ' ').trim())
    .filter((paragraph) => paragraph.length >= 24 && !paragraph.startsWith('|'));
  return paragraphs[0]?.slice(0, 320) ?? '';
}

/** 将三种源格式统一收敛为构建器可审计的事实集合。 */
function normalizeSourceFacts(sourceKey: string, source: string): NormalizedSourceFacts {
  const { body, parsed } = readFrontmatter(source);
  const frontmatterText = extractFrontmatterText(source);
  const sourceFormat: SourceFormat = parsed
    ? 'yaml-frontmatter'
    : source.startsWith('---')
      ? 'invalid-yaml-frontmatter'
      : 'markdown-sections';
  const colors = extractNamedColors(source);
  const fontFamilies: string[] = [];
  const fontSizes: number[] = [];
  const fontWeights: number[] = [];
  const lineHeights: number[] = [];
  const radii: number[] = [];
  const shadows: string[] = [];

  if (parsed) {
    flattenObject(parsed.colors, (keyPath, leaf) => {
      if (typeof leaf !== 'string' || !/^#[0-9a-f]{3,8}$/i.test(leaf)) return;
      const key = normalizeFactKey(keyPath.join('-'));
      if (key) colors[key] = leaf.toLocaleLowerCase();
    });
    flattenObject(parsed.typography, (keyPath, leaf) => {
      const key = keyPath.at(-1)?.toLocaleLowerCase() ?? '';
      if (key === 'fontfamily' && typeof leaf === 'string') appendUnique(fontFamilies, [leaf]);
      if (key === 'fontsize') appendUnique(fontSizes, parsePixelValues(leaf));
      if (key === 'fontweight' && Number.isFinite(Number(leaf))) {
        appendUnique(fontWeights, [Number(leaf)]);
      }
      if (key === 'lineheight' && Number.isFinite(Number(leaf))) {
        appendUnique(lineHeights, [Number(leaf)]);
      }
    });
    flattenObject(parsed.rounded, (_keyPath, leaf) => appendUnique(radii, parsePixelValues(leaf)));
    flattenObject(parsed.components, (keyPath, leaf) => {
      if (keyPath.some((key) => /shadow/i.test(key)) && typeof leaf === 'string') {
        appendUnique(shadows, [leaf]);
      }
    });
  }

  for (const match of source.matchAll(/fontFamily:\s*["']?([^\n"']+(?:["'][^\n]*)?)/gi)) {
    appendUnique(fontFamilies, [match[1]!.trim().replaceAll(/^["']|["']$/g, '')]);
  }
  for (const match of source.matchAll(/(?:font size|font-size|fontsize)[^\n\d]{0,16}([0-9]+(?:\.[0-9]+)?)px/gi)) {
    appendUnique(fontSizes, [Number(match[1])]);
  }
  for (const match of source.matchAll(/(?:border )?radius[^\n\d]{0,16}([0-9]+(?:\.[0-9]+)?)px/gi)) {
    appendUnique(radii, [Number(match[1])]);
  }
  const roundedSection = frontmatterText.match(/(?:^|\n)rounded:\s*\n([\s\S]*?)(?=\n\S|$)/i)?.[1] ?? '';
  appendUnique(radii, parsePixelValues(roundedSection));
  for (const match of source.matchAll(/fontWeight:\s*["']?([0-9]{3})/gi)) {
    appendUnique(fontWeights, [Number(match[1])]);
  }
  for (const match of source.matchAll(/lineHeight:\s*["']?([0-9]+(?:\.[0-9]+)?)/gi)) {
    appendUnique(lineHeights, [Number(match[1])]);
  }
  for (const line of source.split('\n')) {
    if (/shadow/i.test(line) && /(?:rgba?\(|#[0-9a-f]{3,8})/i.test(line)) {
      appendUnique(shadows, [line.replaceAll(/^[\s*-]+|[`*]$/g, '').trim().slice(0, 240)]);
    }
  }

  return {
    sourceFormat,
    name: typeof parsed?.name === 'string' ? parsed.name : extractFallbackName(sourceKey, body),
    description:
      typeof parsed?.description === 'string'
        ? parsed.description
        : extractFallbackDescription(body),
    colors,
    fontFamilies,
    fontSizes: fontSizes.sort((left, right) => left - right),
    fontWeights: fontWeights.sort((left, right) => left - right),
    lineHeights: lineHeights.sort((left, right) => left - right),
    radii: radii.filter((value) => value <= 9999).sort((left, right) => left - right),
    shadows,
  };
}

async function readPreviousManifest(): Promise<SourceManifest | null> {
  try {
    return JSON.parse(await readFile(MANIFEST_PATH, 'utf8')) as SourceManifest;
  } catch {
    return null;
  }
}

function resolveImportedAt(
  previousManifest: SourceManifest | null,
  id: string,
  sourceHash: string,
): string {
  const previous = previousManifest?.entries.find(
    (entry) => entry.id === id && entry.sourceHash === sourceHash,
  );
  return previous?.importedAt ?? new Date().toISOString();
}

async function main(): Promise<void> {
  const designDirectory = resolveSourceDirectory();
  const previousManifest = await readPreviousManifest();
  const previousClipEntries = previousManifest?.entries.filter((entry) => entry.kind === 'clip-css') ?? [];
  const directoryEntries = await readdir(designDirectory, { withFileTypes: true });
  const sourceKeys = directoryEntries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));
  const importStartedAt = new Date().toISOString();
  const entries: SourceManifestEntry[] = previousClipEntries.map((entry) => ({
    ...entry,
    importedAt: entry.importedAt ?? importStartedAt,
  }));
  const recipeInputs: InspiredRecipeInput[] = [];

  await mkdir(NORMALIZED_DIRECTORY, { recursive: true });
  for (const sourceKey of sourceKeys) {
    const designFile = path.join(designDirectory, sourceKey, 'DESIGN.md');
    let source: string;
    try {
      source = await readText(designFile);
    } catch {
      continue;
    }

    const id = `inspired-${sourceKey === 'linear.app' ? 'linear' : sourceKey.replaceAll('.', '-')}`;
    const sourceHash = sha256(source);
    const normalizedFile = `normalized/${id}.json`;
    const importedAt = resolveImportedAt(previousManifest, id, sourceHash);
    const sourceFacts = normalizeSourceFacts(sourceKey, source);
    const normalized = {
      schemaVersion: 2,
      id,
      source: 'inspired',
      sourceKey,
      sourcePath: `design-md/${sourceKey}/DESIGN.md`,
      sourceHash,
      importedAt,
      sourceFacts,
    };

    await writeFile(
      path.join(WORKSPACE_ROOT, 'sources', normalizedFile),
      `${JSON.stringify(normalized, null, 2)}\n`,
      'utf8',
    );
    entries.push({
      id,
      kind: 'awesome-design-md',
      sourcePath: normalized.sourcePath,
      sourceHash,
      importedAt,
      normalizedFile,
    });
    recipeInputs.push({
      id,
      sourceKey,
      sourcePath: normalized.sourcePath,
      sourceHash,
      colors: sourceFacts.colors,
      fontFamilies: sourceFacts.fontFamilies,
      fontWeights: sourceFacts.fontWeights,
      lineHeights: sourceFacts.lineHeights,
      radii: sourceFacts.radii,
    });
  }

  const inspiredCount = entries.filter((entry) => entry.kind === 'awesome-design-md').length;
  if (inspiredCount !== 74) {
    throw new Error(`外部主题数量应为 74，当前解析到 ${inspiredCount}。`);
  }

  await Promise.all([
    writeFile(
      MANIFEST_PATH,
      `${JSON.stringify({ schemaVersion: 2, entries }, null, 2)}\n`,
      'utf8',
    ),
    writeFile(
      path.join(WORKSPACE_ROOT, 'sources/inspired-recipe-inputs.json'),
      `${JSON.stringify({ schemaVersion: 1, themes: recipeInputs }, null, 2)}\n`,
      'utf8',
    ),
  ]);
  console.log(`已归一化 ${inspiredCount} 套外部主题源数据，并保留 ${previousClipEntries.length} 套 Clip 来源记录。`);
}

await main();
