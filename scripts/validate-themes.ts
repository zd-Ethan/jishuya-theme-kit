import { access, readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  createArcoComponentCss,
  createArcoLessVariables,
} from '../packages/theme-kit/src/adapters/arco';
import { contrastRatio } from '../packages/theme-kit/src/color';
import { createNaiveThemeOverrides } from '../packages/theme-kit/src/adapters/naive';
import {
  createVxeColorVariables,
  VXE_COLOR_VARIABLE_ALLOWLIST,
} from '../packages/theme-kit/src/adapters/vxe';
import { allThemes } from '../packages/theme-kit/src/presets';
import type { ThemeRecipe } from '../packages/theme-kit/src/types';
import { sha256, WORKSPACE_ROOT } from './shared';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

/** 校验一个组件实际前景色与背景色的正文对比度。 */
function validateColorPair(
  themeId: string,
  label: string,
  foreground: string,
  background: string,
): void {
  const ratio = contrastRatio(foreground, background);
  assert(ratio >= 4.5, `${themeId}: ${label}对比度仅 ${ratio.toFixed(2)}。`);
}

function validateRanges(theme: ThemeRecipe): void {
  assert(
    theme.typography.baseFontSize >= 12 && theme.typography.baseFontSize <= 16,
    `${theme.id}: 基础字号超出 12px 至 16px。`,
  );
  for (const height of Object.values(theme.density).filter(
    (value): value is number => typeof value === 'number',
  ).slice(0, 4)) {
    assert(height >= 24 && height <= 44, `${theme.id}: 控件高度超出 24px 至 44px。`);
  }
  assert(theme.shape.borderWidth >= 0 && theme.shape.borderWidth <= 2, `${theme.id}: 边框宽度越界。`);
  assert(theme.components.cardRadius <= 16, `${theme.id}: 卡片圆角超过 16px。`);
}

function validateContrast(theme: ThemeRecipe): void {
  const surfaces = [theme.colors.canvas, theme.colors.surface, theme.colors.surfaceRaised];
  for (const surface of surfaces) {
    for (const [label, textColor] of [
      ['主文字', theme.colors.textPrimary],
      ['次文字', theme.colors.textSecondary],
      ['弱化文字', theme.colors.textMuted],
    ] as const) {
      validateColorPair(theme.id, `${label}与 ${surface} 的`, textColor, surface);
    }
  }
  validateColorPair(
    theme.id,
    '主按钮文字',
    theme.colors.onPrimary,
    theme.colors.primary,
  );
}

async function validateSources(): Promise<void> {
  const manifestPath = path.join(WORKSPACE_ROOT, 'sources/source-manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {
    schemaVersion: number;
    entries: Array<{
      id: string;
      sourcePath: string;
      sourceHash: string;
      importedAt: string;
      normalizedFile: string;
    }>;
  };
  assert(manifest.schemaVersion === 2, '来源清单版本必须为 2。');
  assert(manifest.entries.length === 82, `来源清单应包含 82 条，当前为 ${manifest.entries.length}。`);
  const manifestById = new Map(manifest.entries.map((entry) => [entry.id, entry]));
  for (const theme of allThemes) {
    const entry = manifestById.get(theme.id);
    assert(entry, `${theme.id}: 来源清单缺少主题记录。`);
    assert(entry.sourcePath === theme.compatibility.sourcePath, `${theme.id}: 来源路径与 Recipe 不一致。`);
    assert(entry.sourceHash === theme.compatibility.sourceHash, `${theme.id}: 来源哈希与 Recipe 不一致。`);
    assert(Boolean(entry.importedAt), `${theme.id}: 来源清单缺少导入时间。`);
    await access(path.join(WORKSPACE_ROOT, 'sources', entry.normalizedFile));
  }
}

function validateAdapters(theme: ThemeRecipe): void {
  const arco = createArcoLessVariables(theme);
  for (const [label, textVariable, backgroundVariable] of [
    ['默认', '@btn-primary-color-text', '@btn-primary-color-bg'],
    ['悬停', '@btn-primary-color-text_hover', '@btn-primary-color-bg_hover'],
    ['按下', '@btn-primary-color-text_active', '@btn-primary-color-bg_active'],
  ] as const) {
    validateColorPair(
      theme.id,
      `Arco 主按钮${label}文字`,
      arco[textVariable]!,
      arco[backgroundVariable]!,
    );
  }
  for (const [label, status, scaleName] of [
    ['成功', 'success', 'success'],
    ['警告', 'warning', 'warning'],
    ['危险', 'danger', 'danger'],
  ] as const) {
    for (const [stateLabel, suffix, scale] of [
      ['默认', '', '6'],
      ['悬停', '_hover', '5'],
      ['按下', '_active', '7'],
    ] as const) {
      validateColorPair(
        theme.id,
        `Arco ${label}按钮${stateLabel}文字`,
        arco[`@btn-primary-color-text_${status}${suffix}`]!,
        arco[`@${scaleName}-${scale}`]!,
      );
    }
  }

  const naive = createNaiveThemeOverrides(theme);
  assert(Object.keys(naive.common ?? {}).length >= 50, `${theme.id}: Naive 公共变量覆盖不足。`);
  assert(Object.keys(naive).length >= 6, `${theme.id}: Naive 组件覆盖不足。`);
  const segmentBackground = naive.Tabs?.colorSegment;
  const segmentActiveBackground = naive.Tabs?.tabColorSegment;
  assert(segmentBackground, `${theme.id}: Naive 分段页签缺少背景色。`);
  assert(segmentActiveBackground, `${theme.id}: Naive 分段页签缺少激活背景色。`);
  for (const [label, textColor] of [
    ['默认', naive.Tabs?.tabTextColorSegment],
    ['悬停', naive.Tabs?.tabTextColorHoverSegment],
    ['禁用', naive.Tabs?.tabTextColorDisabledSegment],
  ] as const) {
    assert(textColor, `${theme.id}: Naive 分段页签缺少${label}文字色。`);
    validateColorPair(theme.id, `Naive 分段页签${label}文字`, textColor, segmentBackground);
  }
  const segmentActiveTextColor = naive.Tabs?.tabTextColorActiveSegment;
  assert(segmentActiveTextColor, `${theme.id}: Naive 分段页签缺少激活文字色。`);
  validateColorPair(
    theme.id,
    'Naive 分段页签激活文字',
    segmentActiveTextColor,
    segmentActiveBackground,
  );
  for (const [label, textColor, background] of [
    ['主按钮', naive.Button?.textColorPrimary, theme.colors.primary],
    ['主按钮悬停', naive.Button?.textColorHoverPrimary, theme.colors.primaryHover],
    ['主按钮按下', naive.Button?.textColorPressedPrimary, theme.colors.primaryPressed],
    ['信息按钮', naive.Button?.textColorInfo, theme.colors.info],
    ['成功按钮', naive.Button?.textColorSuccess, theme.colors.success],
    ['警告按钮', naive.Button?.textColorWarning, theme.colors.warning],
    ['错误按钮', naive.Button?.textColorError, theme.colors.error],
  ] as const) {
    assert(textColor, `${theme.id}: Naive ${label}缺少文字色。`);
    validateColorPair(theme.id, `Naive ${label}文字`, textColor, background);
  }

  const vxe = createVxeColorVariables(theme);
  for (const variableName of Object.keys(vxe)) {
    assert(VXE_COLOR_VARIABLE_ALLOWLIST.has(variableName), `${theme.id}: VXE 变量未进入白名单。`);
    assert(variableName.includes('color'), `${theme.id}: VXE 输出了非颜色变量 ${variableName}。`);
  }
  validateColorPair(
    theme.id,
    'VXE 表头文字',
    vxe['--vxe-ui-table-header-font-color'],
    vxe['--vxe-ui-table-header-background-color'],
  );
  validateColorPair(
    theme.id,
    'VXE 表尾文字',
    vxe['--vxe-ui-table-footer-font-color'],
    vxe['--vxe-ui-table-footer-background-color'],
  );
  validateColorPair(
    theme.id,
    'VXE 斑马纹正文',
    vxe['--vxe-ui-font-color'],
    vxe['--vxe-ui-table-row-striped-background-color'],
  );
}

async function validateArtifacts(): Promise<void> {
  const outputRoot = path.join(WORKSPACE_ROOT, 'public/generated-themes');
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
  for (const theme of allThemes) {
    for (const file of requiredFiles) {
      await access(path.join(outputRoot, theme.id, file));
    }
    const manifest = JSON.parse(
      await readFile(path.join(outputRoot, theme.id, 'manifest.json'), 'utf8'),
    ) as {
      schemaVersion: number;
      id: string;
      assets: Record<string, string>;
      assetHashes: Record<string, string>;
    };
    assert(manifest.schemaVersion === 2, `${theme.id}: 产物清单版本必须为 2。`);
    assert(manifest.id === theme.id, `${theme.id}: 产物清单 ID 不一致。`);
    for (const [assetKey, assetFile] of Object.entries(manifest.assets)) {
      assert(!path.isAbsolute(assetFile), `${theme.id}: ${assetKey} 资源路径不得为绝对路径。`);
      const assetContent = await readFile(path.join(outputRoot, theme.id, assetFile));
      assert(
        manifest.assetHashes[assetKey] === sha256(assetContent),
        `${theme.id}: ${assetKey} 资源哈希不一致。`,
      );
    }
    const vxeCss = await readFile(path.join(outputRoot, theme.id, manifest.assets.vxe), 'utf8');
    assert(!/--vxe-[^:]*?(radius|height|width|size|padding|margin|shadow)/.test(vxeCss), `${theme.id}: VXE 产物包含结构变量。`);
    const arcoCss = await readFile(path.join(outputRoot, theme.id, manifest.assets.arco), 'utf8');
    assert(
      arcoCss.endsWith(createArcoComponentCss(theme)),
      `${theme.id}: Arco 多行输入框圆角覆盖缺失。`,
    );
  }
}

async function main(): Promise<void> {
  assert(allThemes.length === 82, `第二阶段主题数量应为 82，当前为 ${allThemes.length}。`);
  assert(allThemes.filter((theme) => theme.source === 'clip').length === 8, 'Clip 主题数量应为 8。');
  assert(allThemes.filter((theme) => theme.source === 'inspired').length === 74, '外部主题数量应为 74。');
  const ids = allThemes.map((theme) => theme.id);
  assert(new Set(ids).size === ids.length, '主题 ID 存在重复。');

  for (const theme of allThemes) {
    assert(theme.compatibility.sourceHash !== 'pending-import', `${theme.id}: 缺少来源哈希。`);
    assert(!path.isAbsolute(theme.compatibility.sourcePath), `${theme.id}: 来源路径不得使用绝对路径。`);
    validateRanges(theme);
    validateContrast(theme);
    validateAdapters(theme);
  }
  await validateSources();
  if (process.argv.includes('--artifacts')) await validateArtifacts();
  console.log(`已通过 ${allThemes.length} 套主题的源码与适配器校验。`);
}

await main();
