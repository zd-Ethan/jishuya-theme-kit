export type ThemeAppearance = 'light' | 'dark';

export type ThemeSource = 'clip' | 'inspired' | 'stringers';

export type ThemeTagId =
  | 'featured'
  | 'minimal-modern'
  | 'editorial-print'
  | 'dark-instrument'
  | 'playful-illustrated'
  | 'retro-tactile'
  | 'bold-graphic'
  | 'hero-metric'
  | 'editorial-list'
  | 'visual-grid'
  | 'tactile-tool'
  | 'atmosphere-media'
  | 'timeline-tracker'
  | 'playful-guide'
  | 'data-console'
  | 'luxurious'
  | 'technical'
  | 'calm'
  | 'warm'
  | 'crisp'
  | 'nostalgic'
  | 'tactile'
  | 'paper'
  | 'glass'
  | 'flat'
  | 'illustrated'
  | 'photo-poster'
  | 'neon'
  | 'condensed'
  | 'mono'
  | 'serif'
  | 'rounded'
  | 'editorial'
  | 'bold'
  | 'playful'
  | 'sans'
  | 'display'
  | 'neon-glow';

export type ThemeCategoryId = ThemeAppearance | ThemeTagId;

export type ThemeArchetypeId =
  | 'neutral'
  | 'soft'
  | 'enterprise'
  | 'terminal'
  | 'immersive'
  | 'precision'
  | 'retro';

/** 主题颜色语义，所有组件库适配器只从这里读取颜色。 */
export interface ThemeColors {
  primary: string;
  primaryHover: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  canvas: string;
  surface: string;
  surfaceRaised: string;
  surfaceMuted: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  focus: string;
  success: string;
  warning: string;
  error: string;
  info: string;
}

/** 主题排版意图，不包含需要单独分发的字体文件。 */
export interface ThemeTypography {
  fontFamily: string;
  monoFontFamily: string;
  baseFontSize: number;
  lineHeight: number;
  regularWeight: number;
  strongWeight: number;
}

/** 主题形状变量。 */
export interface ThemeShape {
  radiusSmall: number;
  radiusMedium: number;
  radiusLarge: number;
  borderWidth: number;
}

/** 主题控件密度。 */
export interface ThemeDensity {
  controlHeightMini: number;
  controlHeightSmall: number;
  controlHeightMedium: number;
  controlHeightLarge: number;
  compactPadding: number;
  regularPadding: number;
}

/** 主题层级阴影。 */
export interface ThemeElevation {
  low: string;
  medium: string;
  high: string;
}

/** 允许少量组件拥有区别于全局形状的特征。 */
export interface ThemeComponentTraits {
  buttonRadius: number;
  inputRadius: number;
  cardRadius: number;
  popupRadius: number;
}

/** 主题来源与组件库兼容信息。 */
export interface ThemeCompatibility {
  sourcePath: string;
  sourceHash: string;
  fontFallback: string;
  arco: string;
  naive: string;
  vxeLegacy: string;
  vxeCurrent: string;
}

/** 单套主题的唯一源码模型。 */
export interface ThemeRecipe {
  id: string;
  name: string;
  shortName: string;
  description: string;
  source: ThemeSource;
  appearance: ThemeAppearance;
  archetype: ThemeArchetypeId;
  tags: ThemeTagId[];
  swatches: [string, string, string];
  colors: ThemeColors;
  typography: ThemeTypography;
  shape: ThemeShape;
  density: ThemeDensity;
  elevation: ThemeElevation;
  components: ThemeComponentTraits;
  compatibility: ThemeCompatibility;
}

/** 业务项目可按适配器裁剪清单，构建阶段仍要求完整资源。 */
export type RuntimeThemeManifest = Omit<ThemeAssetManifest, 'assets' | 'assetHashes'> & {
  assets: Partial<ThemeAssetManifest['assets']>;
  assetHashes: Partial<ThemeAssetManifest['assetHashes']>;
};

export type DeepPartial<T> = {
  [Key in keyof T]?: T[Key] extends object ? DeepPartial<T[Key]> : T[Key];
};

export type ThemeRecipePatch = Omit<
  ThemeRecipe,
  'colors' | 'typography' | 'shape' | 'density' | 'elevation' | 'components' | 'compatibility' | 'tags'
> & {
  tags?: ThemeTagId[];
  colors: Partial<ThemeColors> & Pick<ThemeColors, 'primary' | 'canvas' | 'textPrimary'>;
  typography?: Partial<ThemeTypography>;
  shape?: Partial<ThemeShape>;
  density?: Partial<ThemeDensity>;
  elevation?: Partial<ThemeElevation>;
  components?: Partial<ThemeComponentTraits>;
  compatibility: Partial<ThemeCompatibility> & Pick<ThemeCompatibility, 'sourcePath'>;
};

/** Studio 与业务项目消费的轻量主题目录项。 */
export interface ThemeCatalogItem {
  id: string;
  name: string;
  shortName: string;
  description: string;
  source: ThemeSource;
  appearance: ThemeAppearance;
  archetype: ThemeArchetypeId;
  tags: ThemeTagId[];
  swatches: [string, string, string];
}

/** 构建产物清单。 */
export interface ThemeAssetManifest extends ThemeCatalogItem {
  schemaVersion: 2;
  /** 相对于主题资源根目录的共享样式，旧版独立 CSS 不需要此项。 */
  arcoBase?: { file: string; hash: string };
  recipeHash: string;
  packageVersion: string;
  resourceVersion: string;
  generatedAt: string;
  assets: {
    semantic: string;
    arco: string;
    arcoVariables: string;
    naive: string;
    naiveJson: string;
    naiveReport: string;
    vxe: string;
  };
  assetHashes: {
    semantic: string;
    arco: string;
    arcoVariables: string;
    naive: string;
    naiveJson: string;
    naiveReport: string;
    vxe: string;
  };
  compatibility: ThemeCompatibility;
}
