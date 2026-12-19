import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import YAML from 'yaml';

import { isThemeTagId } from '../packages/theme-kit/src/categories';
import { contrastRatio } from '../packages/theme-kit/src/color';
import { sha256, WORKSPACE_ROOT } from './shared';
import { mapDesktopColors, parseMarkdownColorTokens, pickStringersColor, type StringersColorToken } from './stringers-colors';

interface StyleIndexEntry {
  slug: string;
  tier: string;
  variants: string;
  accent: string;
  skeleton: string;
  mood: string;
  material: string;
  typeface: string;
}

interface SourceStyle {
  id: string;
  slug: string;
  name: string;
  description: string;
  sourcePath: string;
  sourceUrl: string;
  sourceHash: string;
  mode: 'light' | 'dark';
  tags: string[];
  colors: Record<string, string>;
  sourceType: 'mobile-style' | 'brand-system';
  tier?: string;
}

interface ParsedStyle {
  name?: string;
  brand?: string;
  slug?: string;
  mode?: string;
  colors?: unknown;
  [key: string]: unknown;
}

const UPSTREAM_COMMIT = 'a15c61f7c150f70805514667e2d293d1beaabb7b';
const FILE_LIST = 'https://data.jsdelivr.com/v1/package/gh/komako-workshop/stringers@' + UPSTREAM_COMMIT + '/flat';
const RAW_ROOT = 'https://raw.githubusercontent.com/komako-workshop/stringers/';
const STYLE_INDEX_URL = 'https://stringers.io/styles/index.tsv';
const STYLE_CARD_ROOT = 'https://stringers.io/styles/cards/';
const TARGET = path.join(WORKSPACE_ROOT, 'sources/stringers-recipe-inputs.json');

function slugify(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** 仅解析文件头中的结构化规范。 */
function parseFrontmatter(content: string): ParsedStyle {
  const match = content.match(/^---\s*\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)\s*(?:\r?\n|$)/);
  if (!match) return {};
  const result: unknown = YAML.parse(match[1]!);
  return result && typeof result === 'object' && !Array.isArray(result) ? result as ParsedStyle : {};
}

/** 保留嵌套的明暗前缀，展开十六进制简写。 */
function collectColors(value: unknown, prefix = '', output: Array<{ key: string; value: string }> = []): Array<{ key: string; value: string }> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return output;
  for (const [key, nested] of Object.entries(value)) {
    const fullKey = prefix ? prefix + '-' + key : key;
    if (typeof nested === 'string' && /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(nested)) {
      let hex = nested.slice(1);
      if (hex.length === 3 || hex.length === 4) hex = [...hex].map((character) => character + character).join('');
      if (hex.length === 6 || hex.length === 8) output.push({ key: fullKey.toLocaleLowerCase(), value: '#' + hex.toLocaleLowerCase() });
    } else if (nested && typeof nested === 'object') {
      collectColors(nested, fullKey, output);
    }
  }
  return output;
}

/** 尊重明确声明。未注明时使用首选画布与黑白文字的对比度判断。 */
function inferMode(frontmatter: ParsedStyle, tokens: StringersColorToken[]): 'dark' | 'light' {
  const declared = String(frontmatter.appearance ?? frontmatter.mode ?? '').toLowerCase();
  if (declared.startsWith('dark')) return 'dark';
  if (declared.startsWith('light')) return 'light';
  const base = pickStringersColor(tokens, 'background', 'dark') ?? tokens.find(({ value }) => value.length === 7)?.value;
  return base && contrastRatio(base, '#ffffff') > contrastRatio(base, '#000000') ? 'dark' : 'light';
}

/** 品牌风格按规范中的排版和视觉特征分类。 */
function classify(slug: string, name: string, frontmatter: ParsedStyle, mode: 'light' | 'dark'): string[] {
  const searchable = [slug, name, JSON.stringify(frontmatter.typography ?? '').replace(/sans[- ]serif/gi, ''), JSON.stringify(frontmatter.description ?? '')].join(' ').toLocaleLowerCase();
  const tags = new Set<string>();
  if (/editorial|magazine|serif|book|paper|reading|print|type/.test(searchable)) tags.add('editorial-print');
  if (/playful|illustrat|toy|kids|game|bubble|fun|colorful/.test(searchable)) tags.add('playful-illustrated');
  if (/retro|vintage|analog|film|cassette|vinyl|heritage|classic/.test(searchable)) tags.add('retro-tactile');
  if (/bold|graphic|poster|brutal|sport|street|loud/.test(searchable)) tags.add('bold-graphic');
  if (mode === 'dark' && /dark|black|night|studio|console|terminal|music|instrument|cyber|goth/.test(searchable)) tags.add('dark-instrument');
  if (/^(?:1password|ableton|adidas-originals|aesop|airbnb|analogue|apple|arc|bang-olufsen|bear|bilibili|figma|ikea|linear|muji|nike|notion|patagonia|polaroid|seiko|sonos|spotify|stripe|vercel)(?:-v2)?$/.test(slug)) tags.add('featured');
  if (![...tags].some((tag) => tag !== 'featured')) tags.add('minimal-modern');
  return [...tags];
}

/** 只接纳已登记的分类。明暗标签按实际变体确定。 */
function mapIndexTags(entry: StyleIndexEntry, mode: 'dark' | 'light'): string[] {
  const values = [entry.skeleton, entry.mood, entry.material, entry.typeface].join(',').split(',');
  const tags = new Set<string>();
  if (entry.tier === 'S') tags.add('featured');
  for (const value of values) {
    const tag = value.trim() === 'luxury' ? 'luxurious' : value.trim();
    if (!isThemeTagId(tag)) throw new Error('未登记的 Stringers 分类：' + tag);
    tags.add(tag);
  }
  if (mode === 'dark' && entry.skeleton.includes('tactile-tool')) tags.add('dark-instrument');
  return [...tags];
}

/** 读取移动端风格索引，一份规范可以包含多个外观。 */
function parseIndex(content: string): StyleIndexEntry[] {
  const [header, ...lines] = content.trim().split(/\r?\n/);
  const fields = header!.split('\t');
  return lines.map((line) => {
    const values = line.split('\t');
    const entry = Object.fromEntries(fields.map((field, index) => [field, values[index] ?? ''])) as unknown as StyleIndexEntry;
    if (!entry.slug || !['S', 'A', 'B'].includes(entry.tier) || !entry.variants || !/^#[0-9a-f]{6}$/i.test(entry.accent)) {
      throw new Error('Stringers 样式索引行无效：' + line);
    }
    return entry;
  });
}

/** 同一份规范只读取一次，共享色板与所选外观的令牌一起参与映射。 */
function buildStyles(sourcePath: string, content: string, entry?: StyleIndexEntry): SourceStyle[] {
  const meta = parseFrontmatter(content);
  const structured = collectColors(meta.colors);
  const tokens = structured.length ? structured : parseMarkdownColorTokens(content);
  if (!tokens.length) throw new Error('未识别到色板：' + sourcePath);
  const slug = entry?.slug ?? slugify(meta.slug ?? sourcePath.split('/')[1]!);
  const name = String(meta.brand ?? meta.name ?? slug).replace(/-v\d+$/, '').replace(/-/g, ' ')
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  const variants = entry ? entry.variants.split('+') : [inferMode(meta, tokens)];
  return variants.map((mode) => {
    if (mode !== 'light' && mode !== 'dark') throw new Error('外观版本无效：' + slug);
    const scoped = tokens.filter(({ key }) => !/^(light|dark)-/.test(key) || key.startsWith(mode + '-'));
    const colors = mapDesktopColors(scoped, mode, entry?.accent);
    const appearance = mode === 'dark' ? '深色' : '浅色';
    return {
      id: entry ? 'stringers-mobile-' + slug + '-' + mode : 'stringers-brand-' + slug,
      slug, name,
      description: appearance + '画布，采用 ' + colors.primary + ' 强调色。',
      sourcePath,
      sourceUrl: entry ? STYLE_CARD_ROOT + slug + '.md' : RAW_ROOT + UPSTREAM_COMMIT + '/' + sourcePath,
      sourceHash: sha256(content),
      mode,
      tags: entry ? mapIndexTags(entry, mode) : classify(slug, name, meta, mode),
      colors,
      sourceType: entry ? 'mobile-style' : 'brand-system',
      ...(entry && { tier: entry.tier }),
    };
  });
}

/** 避免单个上游请求挂起整个导入。 */
async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error('Stringers 请求失败：' + response.status + ' ' + url);
  return response.text();
}

/** 固定品牌仓库版本，限制并发，在全部校验完成后才写入配方。 */
async function main(): Promise<void> {
  const tree = JSON.parse(await fetchText(FILE_LIST)) as { files: Array<{ name: string }> };
  const brandPaths = tree.files.map(({ name }) => name.slice(1)).filter((name) => /^design-md\/[^/]+\/DESIGN\.md$/.test(name));
  const indexRows = parseIndex(await fetchText(STYLE_INDEX_URL));
  const jobs = [
    ...brandPaths.map((file) => async () => buildStyles(file, await fetchText(RAW_ROOT + UPSTREAM_COMMIT + '/' + file))),
    ...indexRows.map((entry) => async () => buildStyles('styles/cards/' + entry.slug + '.md', await fetchText(STYLE_CARD_ROOT + entry.slug + '.md'), entry)),
  ];
  const styles: SourceStyle[] = [];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let job = jobs.pop(); job; job = jobs.pop()) styles.push(...await job());
  }));
  styles.sort((left, right) => left.id.localeCompare(right.id));
  if (brandPaths.length !== 300 || indexRows.length !== 301 || styles.length !== 790 || new Set(styles.map(({ id }) => id)).size !== styles.length) {
    throw new Error('Stringers 数量或 ID 异常，请检查上游规范与外观版本。');
  }
  const result = {
    schemaVersion: 2, upstreamCommit: UPSTREAM_COMMIT, mobileIndexUrl: STYLE_INDEX_URL,
    mobileStyleCount: indexRows.length, mobileThemeCount: styles.length - brandPaths.length,
    brandStyleCount: brandPaths.length, styles,
  };
  const json = JSON.stringify(result, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    if (json !== (await readFile(TARGET, 'utf8')).replaceAll('\r\n', '\n')) throw new Error('来源哈希、标签或配色与本地配方不一致。');
    console.log('已比对 601 份来源与 790 套配方的哈希、标签和配色。');
  } else {
    await writeFile(TARGET, json, 'utf8');
    console.log('已导入 ' + styles.length + ' 套 Stringers 主题。');
  }
}

await main();
