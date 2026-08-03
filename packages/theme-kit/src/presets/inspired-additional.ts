import inspiredRecipeInputsJson from '../../../../sources/inspired-recipe-inputs.json';

import { contrastRatio } from '../color';
import { createThemeRecipe } from '../factory';
import type {
  ThemeAppearance,
  ThemeArchetypeId,
  ThemeColors,
  ThemeComponentTraits,
  ThemeRecipe,
  ThemeShape,
  ThemeTypography,
} from '../types';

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

interface InspiredThemeMetadata {
  sourceKey: string;
  shortName: string;
  appearance: ThemeAppearance;
  archetype: ThemeArchetypeId;
  primary: string;
  canvas: string;
  textPrimary: string;
  description?: string;
}

const CURATED_SOURCE_KEYS = new Set([
  'airbnb',
  'apple',
  'bmw',
  'dell-1996',
  'ibm',
  'linear.app',
  'nintendo-2001',
  'spotify',
  'stripe',
  'warp',
]);

const ARCHETYPE_LABELS: Record<ThemeArchetypeId, string> = {
  neutral: '中性',
  soft: '柔和',
  enterprise: '企业',
  terminal: '终端',
  immersive: '沉浸',
  precision: '精密',
  retro: '复古',
};

// 明暗、母版和三项基础颜色均经过人工确认；其余变量由标准源事实生成。
const ADDITIONAL_THEME_METADATA: InspiredThemeMetadata[] = [
  { sourceKey: 'airtable', shortName: 'Airtable', appearance: 'light', archetype: 'precision', primary: '#181d26', canvas: '#ffffff', textPrimary: '#181d26' },
  { sourceKey: 'binance', shortName: 'Binance', appearance: 'dark', archetype: 'terminal', primary: '#fcd535', canvas: '#0b0e11', textPrimary: '#eaecef' },
  { sourceKey: 'bmw-m', shortName: 'BMW M', appearance: 'dark', archetype: 'enterprise', primary: '#0066b1', canvas: '#000000', textPrimary: '#ffffff' },
  { sourceKey: 'bugatti', shortName: 'Bugatti', appearance: 'dark', archetype: 'enterprise', primary: '#ffffff', canvas: '#000000', textPrimary: '#ffffff' },
  { sourceKey: 'cal', shortName: 'Cal', appearance: 'light', archetype: 'precision', primary: '#111111', canvas: '#ffffff', textPrimary: '#111111' },
  { sourceKey: 'claude', shortName: 'Claude', appearance: 'light', archetype: 'soft', primary: '#cc785c', canvas: '#faf9f5', textPrimary: '#141413' },
  { sourceKey: 'clay', shortName: 'Clay', appearance: 'light', archetype: 'soft', primary: '#0a0a0a', canvas: '#fffaf0', textPrimary: '#0a0a0a' },
  { sourceKey: 'clickhouse', shortName: 'ClickHouse', appearance: 'dark', archetype: 'terminal', primary: '#faff69', canvas: '#0a0a0a', textPrimary: '#ffffff' },
  { sourceKey: 'cohere', shortName: 'Cohere', appearance: 'light', archetype: 'soft', primary: '#003c33', canvas: '#ffffff', textPrimary: '#212121' },
  { sourceKey: 'coinbase', shortName: 'Coinbase', appearance: 'light', archetype: 'neutral', primary: '#0052ff', canvas: '#ffffff', textPrimary: '#0a0b0d' },
  { sourceKey: 'composio', shortName: 'Composio', appearance: 'dark', archetype: 'terminal', primary: '#1a26ff', canvas: '#0f0f0f', textPrimary: '#ffffff' },
  { sourceKey: 'cursor', shortName: 'Cursor', appearance: 'light', archetype: 'precision', primary: '#f54e00', canvas: '#f7f7f4', textPrimary: '#26251e' },
  { sourceKey: 'elevenlabs', shortName: 'ElevenLabs', appearance: 'light', archetype: 'precision', primary: '#292524', canvas: '#f5f5f5', textPrimary: '#0c0a09' },
  { sourceKey: 'expo', shortName: 'Expo', appearance: 'light', archetype: 'precision', primary: '#000000', canvas: '#ffffff', textPrimary: '#171717' },
  { sourceKey: 'ferrari', shortName: 'Ferrari', appearance: 'dark', archetype: 'enterprise', primary: '#da291c', canvas: '#181818', textPrimary: '#ffffff' },
  { sourceKey: 'figma', shortName: 'Figma', appearance: 'light', archetype: 'precision', primary: '#000000', canvas: '#ffffff', textPrimary: '#000000' },
  { sourceKey: 'framer', shortName: 'Framer', appearance: 'dark', archetype: 'immersive', primary: '#0099ff', canvas: '#090909', textPrimary: '#ffffff' },
  { sourceKey: 'hashicorp', shortName: 'HashiCorp', appearance: 'dark', archetype: 'enterprise', primary: '#2b89ff', canvas: '#000000', textPrimary: '#ffffff' },
  { sourceKey: 'hp', shortName: 'HP', appearance: 'light', archetype: 'enterprise', primary: '#024ad8', canvas: '#ffffff', textPrimary: '#1a1a1a' },
  { sourceKey: 'intercom', shortName: 'Intercom', appearance: 'light', archetype: 'soft', primary: '#111111', canvas: '#f5f1ec', textPrimary: '#111111' },
  { sourceKey: 'kraken', shortName: 'Kraken', appearance: 'light', archetype: 'soft', primary: '#7132f5', canvas: '#ffffff', textPrimary: '#101114' },
  { sourceKey: 'lamborghini', shortName: 'Lamborghini', appearance: 'dark', archetype: 'enterprise', primary: '#ffc000', canvas: '#000000', textPrimary: '#ffffff' },
  { sourceKey: 'lovable', shortName: 'Lovable', appearance: 'dark', archetype: 'soft', primary: '#fcfbf8', canvas: '#1c1c1c', textPrimary: '#fcfbf8' },
  { sourceKey: 'mastercard', shortName: 'Mastercard', appearance: 'light', archetype: 'soft', primary: '#eb001b', canvas: '#f3f0ee', textPrimary: '#141413' },
  { sourceKey: 'meta', shortName: 'Meta', appearance: 'light', archetype: 'neutral', primary: '#0064e0', canvas: '#ffffff', textPrimary: '#1c1e21' },
  { sourceKey: 'minimax', shortName: 'MiniMax', appearance: 'light', archetype: 'immersive', primary: '#ff5530', canvas: '#ffffff', textPrimary: '#0a0a0a' },
  { sourceKey: 'mintlify', shortName: 'Mintlify', appearance: 'light', archetype: 'precision', primary: '#00b48a', canvas: '#ffffff', textPrimary: '#0a0a0a' },
  { sourceKey: 'miro', shortName: 'Miro', appearance: 'light', archetype: 'soft', primary: '#4262ff', canvas: '#ffffff', textPrimary: '#1c1c1e' },
  { sourceKey: 'mistral.ai', shortName: 'Mistral', appearance: 'light', archetype: 'retro', primary: '#fa520f', canvas: '#ffffff', textPrimary: '#1f1f1f' },
  { sourceKey: 'mongodb', shortName: 'MongoDB', appearance: 'light', archetype: 'enterprise', primary: '#00b545', canvas: '#ffffff', textPrimary: '#001e2b' },
  { sourceKey: 'nike', shortName: 'Nike', appearance: 'light', archetype: 'immersive', primary: '#111111', canvas: '#ffffff', textPrimary: '#111111' },
  { sourceKey: 'notion', shortName: 'Notion', appearance: 'light', archetype: 'soft', primary: '#5645d4', canvas: '#ffffff', textPrimary: '#1a1a1a' },
  { sourceKey: 'nvidia', shortName: 'NVIDIA', appearance: 'light', archetype: 'enterprise', primary: '#76b900', canvas: '#ffffff', textPrimary: '#000000' },
  { sourceKey: 'ollama', shortName: 'Ollama', appearance: 'light', archetype: 'neutral', primary: '#000000', canvas: '#ffffff', textPrimary: '#000000' },
  { sourceKey: 'opencode.ai', shortName: 'OpenCode', appearance: 'light', archetype: 'terminal', primary: '#201d1d', canvas: '#fdfcfc', textPrimary: '#201d1d' },
  { sourceKey: 'pinterest', shortName: 'Pinterest', appearance: 'light', archetype: 'soft', primary: '#e60023', canvas: '#ffffff', textPrimary: '#000000' },
  { sourceKey: 'playstation', shortName: 'PlayStation', appearance: 'dark', archetype: 'immersive', primary: '#0070d1', canvas: '#000000', textPrimary: '#ffffff' },
  { sourceKey: 'posthog', shortName: 'PostHog', appearance: 'light', archetype: 'retro', primary: '#f7a501', canvas: '#eeefe9', textPrimary: '#23251d' },
  { sourceKey: 'raycast', shortName: 'Raycast', appearance: 'dark', archetype: 'immersive', primary: '#ffffff', canvas: '#07080a', textPrimary: '#f4f4f6' },
  { sourceKey: 'renault', shortName: 'Renault', appearance: 'light', archetype: 'enterprise', primary: '#ffed00', canvas: '#ffffff', textPrimary: '#000000' },
  { sourceKey: 'replicate', shortName: 'Replicate', appearance: 'light', archetype: 'precision', primary: '#ea2804', canvas: '#f9f7f3', textPrimary: '#202020' },
  { sourceKey: 'resend', shortName: 'Resend', appearance: 'dark', archetype: 'precision', primary: '#fcfdff', canvas: '#000000', textPrimary: '#fcfdff' },
  { sourceKey: 'revolut', shortName: 'Revolut', appearance: 'dark', archetype: 'soft', primary: '#494fdf', canvas: '#000000', textPrimary: '#ffffff' },
  { sourceKey: 'runwayml', shortName: 'Runway', appearance: 'dark', archetype: 'immersive', primary: '#fefefe', canvas: '#030303', textPrimary: '#ffffff' },
  { sourceKey: 'sanity', shortName: 'Sanity', appearance: 'dark', archetype: 'precision', primary: '#f36458', canvas: '#212121', textPrimary: '#ffffff' },
  { sourceKey: 'sentry', shortName: 'Sentry', appearance: 'light', archetype: 'soft', primary: '#6a5fc1', canvas: '#ffffff', textPrimary: '#1f1633' },
  { sourceKey: 'shopify', shortName: 'Shopify', appearance: 'dark', archetype: 'immersive', primary: '#99b3ad', canvas: '#000000', textPrimary: '#ffffff' },
  { sourceKey: 'slack', shortName: 'Slack', appearance: 'light', archetype: 'soft', primary: '#4a154b', canvas: '#ffffff', textPrimary: '#1d1d1d' },
  { sourceKey: 'spacex', shortName: 'SpaceX', appearance: 'dark', archetype: 'enterprise', primary: '#ffffff', canvas: '#000000', textPrimary: '#ffffff' },
  { sourceKey: 'starbucks', shortName: 'Starbucks', appearance: 'light', archetype: 'soft', primary: '#00754a', canvas: '#faf6ee', textPrimary: '#1e3932' },
  { sourceKey: 'supabase', shortName: 'Supabase', appearance: 'light', archetype: 'precision', primary: '#24b47e', canvas: '#ffffff', textPrimary: '#171717' },
  { sourceKey: 'superhuman', shortName: 'Superhuman', appearance: 'light', archetype: 'soft', primary: '#1b1938', canvas: '#ffffff', textPrimary: '#292827' },
  { sourceKey: 'tesla', shortName: 'Tesla', appearance: 'light', archetype: 'enterprise', primary: '#3e6ae1', canvas: '#ffffff', textPrimary: '#171a20' },
  { sourceKey: 'theverge', shortName: 'The Verge', appearance: 'dark', archetype: 'retro', primary: '#3cffd0', canvas: '#131313', textPrimary: '#ffffff' },
  { sourceKey: 'together.ai', shortName: 'Together AI', appearance: 'light', archetype: 'precision', primary: '#000000', canvas: '#ffffff', textPrimary: '#000000' },
  { sourceKey: 'uber', shortName: 'Uber', appearance: 'light', archetype: 'enterprise', primary: '#000000', canvas: '#ffffff', textPrimary: '#000000' },
  { sourceKey: 'vercel', shortName: 'Vercel', appearance: 'light', archetype: 'precision', primary: '#171717', canvas: '#ffffff', textPrimary: '#171717' },
  { sourceKey: 'vodafone', shortName: 'Vodafone', appearance: 'light', archetype: 'enterprise', primary: '#e60000', canvas: '#ffffff', textPrimary: '#25282b' },
  { sourceKey: 'voltagent', shortName: 'VoltAgent', appearance: 'dark', archetype: 'terminal', primary: '#00d992', canvas: '#101010', textPrimary: '#f2f2f2' },
  { sourceKey: 'webflow', shortName: 'Webflow', appearance: 'light', archetype: 'precision', primary: '#146ef5', canvas: '#ffffff', textPrimary: '#080808' },
  { sourceKey: 'wired', shortName: 'WIRED', appearance: 'light', archetype: 'retro', primary: '#000000', canvas: '#ffffff', textPrimary: '#000000' },
  { sourceKey: 'wise', shortName: 'Wise', appearance: 'light', archetype: 'soft', primary: '#9fe870', canvas: '#ffffff', textPrimary: '#0e0f0c' },
  { sourceKey: 'x.ai', shortName: 'xAI', appearance: 'dark', archetype: 'precision', primary: '#ffffff', canvas: '#0a0a0a', textPrimary: '#ffffff' },
  { sourceKey: 'zapier', shortName: 'Zapier', appearance: 'light', archetype: 'retro', primary: '#ff4f00', canvas: '#fffefb', textPrimary: '#201515' },
];

const recipeInputs = (inspiredRecipeInputsJson as unknown as { themes: InspiredRecipeInput[] }).themes;
const recipeInputBySourceKey = new Map(recipeInputs.map((input) => [input.sourceKey, input]));

function findColor(input: InspiredRecipeInput, keys: string[]): string | undefined {
  for (const key of keys) {
    const color = input.colors[key];
    if (color) return color;
  }
  return undefined;
}

function findReadableColor(
  input: InspiredRecipeInput,
  keys: string[],
  background: string,
): string | undefined {
  return keys
    .map((key) => input.colors[key])
    .find((color): color is string => Boolean(color) && contrastRatio(color, background) >= 4.5);
}

function chooseOnPrimary(primary: string): string {
  const darkText = '#101114';
  return contrastRatio(darkText, primary) >= contrastRatio('#ffffff', primary)
    ? darkText
    : '#ffffff';
}

function createTypographyPatch(input: InspiredRecipeInput): Partial<ThemeTypography> | undefined {
  const sourceFont =
    input.fontFamilies.find(
      (font) =>
        !/(display|headline|editorial|serif)/i.test(font) &&
        /(sans|system|inter|ui|text|move|plex|geist|grotesk|helvetica|arial)/i.test(font),
    ) ?? input.fontFamilies[0];
  if (!sourceFont) return undefined;

  const genericFallback = /serif/i.test(sourceFont) && !/sans-serif/i.test(sourceFont)
    ? "'Songti SC', serif"
    : "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif";
  const fontFamily = /(sans-serif|\bserif\b|monospace|system-ui)/i.test(sourceFont)
    ? sourceFont
    : `${sourceFont}, ${genericFallback}`;
  const regularWeight = input.fontWeights.includes(400) ? 400 : undefined;
  const strongWeight = input.fontWeights.find((weight) => weight >= 600 && weight <= 800);
  const lineHeight = input.lineHeights.find((value) => value >= 1.4 && value <= 1.65);

  return {
    fontFamily,
    ...(regularWeight ? { regularWeight } : {}),
    ...(strongWeight ? { strongWeight } : {}),
    ...(lineHeight ? { lineHeight } : {}),
  };
}

function createShapePatches(
  input: InspiredRecipeInput,
  archetype: ThemeArchetypeId,
): { shape?: Partial<ThemeShape>; components?: Partial<ThemeComponentTraits> } {
  const radii = [...new Set(input.radii.filter((radius) => radius >= 0 && radius <= 16))].sort(
    (left, right) => left - right,
  );
  if (!radii.length) return {};

  const radiusSmall = radii[0] ?? 0;
  const radiusMedium = radii[Math.floor((radii.length - 1) / 2)] ?? radiusSmall;
  const radiusLarge = radii.at(-1) ?? radiusMedium;
  const usesPillControls = archetype === 'immersive' && input.radii.includes(9999);
  return {
    shape: { radiusSmall, radiusMedium, radiusLarge },
    components: {
      buttonRadius: usesPillControls ? 9999 : radiusMedium,
      inputRadius: usesPillControls ? 9999 : radiusMedium,
      cardRadius: radiusLarge,
      popupRadius: radiusLarge,
    },
  };
}

function createColorPatch(
  input: InspiredRecipeInput,
  metadata: InspiredThemeMetadata,
): Partial<ThemeColors> & Pick<ThemeColors, 'primary' | 'canvas' | 'textPrimary'> {
  const surfaceKeys = metadata.appearance === 'dark'
    ? ['surface', 'surface-1', 'surface-card', 'surface-dark-elevated', 'surface-elevated', 'canvas-night-elevated', 'canvas-soft']
    : ['surface', 'surface-1', 'surface-card', 'surface-soft', 'canvas-soft', 'surface-light', 'surface-canvas-light'];
  const surface = findReadableColor(input, surfaceKeys, metadata.textPrimary);
  const surfaceRaised = findReadableColor(
    input,
    ['surface-elevated', 'surface-2', 'surface-card-elevated', 'surface-raised', ...surfaceKeys],
    metadata.textPrimary,
  );
  const textSecondary = findReadableColor(
    input,
    ['body', 'body-strong', 'ink-muted', 'text-secondary', 'secondary-text', 'charcoal', 'slate'],
    metadata.canvas,
  );
  const textMuted = findReadableColor(
    input,
    ['muted', 'mute', 'ink-subtle', 'text-tertiary', 'stone', 'ash', 'body'],
    metadata.canvas,
  );

  return {
    primary: metadata.primary,
    canvas: metadata.canvas,
    textPrimary: metadata.textPrimary,
    onPrimary: chooseOnPrimary(metadata.primary),
    ...(findColor(input, ['primary-hover', 'primary-bright', 'primary-soft'])
      ? { primaryHover: findColor(input, ['primary-hover', 'primary-bright', 'primary-soft']) }
      : {}),
    ...(findColor(input, ['primary-pressed', 'primary-active', 'primary-deep', 'primary-dark'])
      ? { primaryPressed: findColor(input, ['primary-pressed', 'primary-active', 'primary-deep', 'primary-dark']) }
      : {}),
    ...(surface ? { surface } : {}),
    ...(surfaceRaised ? { surfaceRaised } : {}),
    ...(findColor(input, ['surface-soft', 'canvas-soft', 'surface-muted'])
      ? { surfaceMuted: findColor(input, ['surface-soft', 'canvas-soft', 'surface-muted']) }
      : {}),
    ...(textSecondary ? { textSecondary } : {}),
    ...(textMuted ? { textMuted } : {}),
    ...(findColor(input, ['hairline', 'border', 'border-gray', 'border-dark'])
      ? { border: findColor(input, ['hairline', 'border', 'border-gray', 'border-dark']) }
      : {}),
    ...(findColor(input, ['hairline-strong', 'border-strong', 'hairline-cool'])
      ? { borderStrong: findColor(input, ['hairline-strong', 'border-strong', 'hairline-cool']) }
      : {}),
    ...(findColor(input, ['ring-focus', 'focus', 'focus-ring', 'focus-cyan'])
      ? { focus: findColor(input, ['ring-focus', 'focus', 'focus-ring', 'focus-cyan']) }
      : {}),
    ...(findColor(input, ['semantic-success', 'success', 'success-text'])
      ? { success: findColor(input, ['semantic-success', 'success', 'success-text']) }
      : {}),
    ...(findColor(input, ['semantic-warning', 'warning', 'accent-warning'])
      ? { warning: findColor(input, ['semantic-warning', 'warning', 'accent-warning']) }
      : {}),
    ...(findColor(input, ['semantic-error', 'error', 'brand-error', 'accent-danger'])
      ? { error: findColor(input, ['semantic-error', 'error', 'brand-error', 'accent-danger']) }
      : {}),
    ...(findColor(input, ['semantic-info', 'info', 'accent-blue-info'])
      ? { info: findColor(input, ['semantic-info', 'info', 'accent-blue-info']) }
      : {}),
  };
}

/** 使用人工元数据和归一化源事实生成剩余 64 套主题。 */
function createAdditionalTheme(metadata: InspiredThemeMetadata): ThemeRecipe {
  const input = recipeInputBySourceKey.get(metadata.sourceKey);
  if (!input) throw new Error(`缺少 ${metadata.sourceKey} 的归一化主题源。`);
  const shapePatches = createShapePatches(input, metadata.archetype);
  const description = metadata.description ??
    `${metadata.shortName} 风格的${metadata.appearance === 'dark' ? '深色' : '浅色'}${ARCHETYPE_LABELS[metadata.archetype]}界面，保留源资料中的颜色、排版与形状意图。`;

  return createThemeRecipe({
    id: input.id,
    name: `Inspired ${metadata.shortName}`,
    shortName: metadata.shortName,
    description,
    source: 'inspired',
    appearance: metadata.appearance,
    archetype: metadata.archetype,
    swatches: [metadata.canvas, findColor(input, ['surface', 'surface-soft', 'canvas-soft']) ?? metadata.canvas, metadata.primary],
    colors: createColorPatch(input, metadata),
    typography: createTypographyPatch(input),
    ...shapePatches,
    compatibility: {
      sourcePath: input.sourcePath,
      sourceHash: input.sourceHash,
      fontFallback: input.fontFamilies.length
        ? '源资料字体未分发，使用声明中的系统字体回退栈。'
        : '源资料未提供可分发 UI 字体，使用主题母版的系统字体回退栈。',
    },
  });
}

const additionalSourceKeys = recipeInputs
  .map((input) => input.sourceKey)
  .filter((sourceKey) => !CURATED_SOURCE_KEYS.has(sourceKey));
if (additionalSourceKeys.length !== ADDITIONAL_THEME_METADATA.length) {
  throw new Error(
    `新增主题元数据应覆盖 ${additionalSourceKeys.length} 套，当前为 ${ADDITIONAL_THEME_METADATA.length} 套。`,
  );
}

export const additionalInspiredThemes: ThemeRecipe[] = ADDITIONAL_THEME_METADATA.map(
  createAdditionalTheme,
);
