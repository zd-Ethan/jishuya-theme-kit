import type { ThemeAppearance, ThemeAssetManifest } from '../types';

interface NaiveThemeModule {
  appearance: ThemeAppearance;
  default: Record<string, unknown>;
}

export interface ThemeRuntimeOptions {
  assetBaseUrl: string;
  document?: Document;
  storageKey?: string;
  onNaiveThemeChange?: (
    overrides: Record<string, unknown>,
    appearance: ThemeAppearance,
  ) => void | Promise<void>;
}

interface LoadedThemeAssets {
  links: HTMLLinkElement[];
  manifest: ThemeAssetManifest;
  naive: NaiveThemeModule;
}

/** 原子加载 Arco、语义、Naive 与 VXE 主题产物。 */
export class ThemeRuntime {
  private readonly document: Document;
  private readonly assetBaseUrl: string;
  private readonly storageKey?: string;
  private readonly onNaiveThemeChange?: ThemeRuntimeOptions['onNaiveThemeChange'];
  private activeAssets?: LoadedThemeAssets;
  private requestId = 0;

  constructor(options: ThemeRuntimeOptions) {
    this.document = options.document ?? document;
    this.assetBaseUrl = options.assetBaseUrl.replace(/\/$/, '');
    this.storageKey = options.storageKey;
    this.onNaiveThemeChange = options.onNaiveThemeChange;
  }

  /** 返回当前已提交的主题 ID。 */
  get activeThemeId(): string | undefined {
    return this.activeAssets?.manifest.id;
  }

  /** 加载并一次性提交目标主题，加载失败时保留旧主题。 */
  async apply(themeId: string): Promise<ThemeAssetManifest> {
    const currentRequestId = ++this.requestId;
    const assets = await this.loadAssets(themeId);

    if (currentRequestId !== this.requestId) {
      this.removeLinks(assets.links);
      throw new Error(`主题 ${themeId} 的加载请求已被更新请求替代。`);
    }

    await this.onNaiveThemeChange?.(assets.naive.default, assets.naive.appearance);
    const previousAssets = this.activeAssets;
    this.commitAttributes(assets.manifest);
    assets.links.forEach((link) => {
      link.media = 'all';
    });
    this.activeAssets = assets;

    this.document.defaultView?.requestAnimationFrame(() => {
      if (previousAssets) this.removeLinks(previousAssets.links);
    });

    if (this.storageKey) {
      this.document.defaultView?.localStorage.setItem(this.storageKey, themeId);
    }
    return assets.manifest;
  }

  /** 读取持久化主题 ID，不负责验证其是否存在。 */
  readStoredThemeId(): string | null {
    if (!this.storageKey) return null;
    return this.document.defaultView?.localStorage.getItem(this.storageKey) ?? null;
  }

  /** 卸载已提交资源并取消未完成请求，供宿主项目切回旧主题实现。 */
  reset(): void {
    this.requestId += 1;
    if (this.activeAssets) this.removeLinks(this.activeAssets.links);
    this.activeAssets = undefined;

    const root = this.document.documentElement;
    root.removeAttribute('data-jishuya-theme');
    root.removeAttribute('data-vxe-ui-theme');
    root.style.removeProperty('color-scheme');
    this.document.body.removeAttribute('arco-theme');
  }

  private async loadAssets(themeId: string): Promise<LoadedThemeAssets> {
    const base = `${this.assetBaseUrl}/${encodeURIComponent(themeId)}`;
    const manifestResponse = await fetch(`${base}/manifest.json`);
    if (!manifestResponse.ok) throw new Error(`主题清单加载失败：${manifestResponse.status}`);
    const manifest = (await manifestResponse.json()) as ThemeAssetManifest;
    const assetNames = manifest.assets ?? {
      semantic: 'semantic.css',
      arco: 'arco.css',
      arcoVariables: 'arco-vars.less',
      naive: 'naive-overrides.mjs',
      naiveJson: '',
      naiveReport: 'naive-token-report.json',
      vxe: 'vxe-colors.css',
    };
    const naivePromise: Promise<NaiveThemeModule> = assetNames.naiveJson
      ? fetch(`${base}/${assetNames.naiveJson}`).then(async (response) => {
          if (!response.ok) throw new Error(`Naive 主题加载失败：${response.status}`);
          const payload = (await response.json()) as {
            appearance: ThemeAppearance;
            overrides: Record<string, unknown>;
          };
          return { appearance: payload.appearance, default: payload.overrides };
        })
      : (import(/* @vite-ignore */ `${base}/${assetNames.naive}`) as Promise<NaiveThemeModule>);
    const links = [
      this.createPendingLink(`${base}/${assetNames.arco}`),
      this.createPendingLink(`${base}/${assetNames.semantic}`),
      this.createPendingLink(`${base}/${assetNames.vxe}`),
    ];

    try {
      const [naive] = await Promise.all([naivePromise, ...links.map((link) => this.waitForLink(link))]);
      return { manifest, naive, links };
    } catch (error) {
      this.removeLinks(links);
      throw error;
    }
  }

  private createPendingLink(href: string): HTMLLinkElement {
    const link = this.document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.media = 'not all';
    link.dataset.jishuyaThemeAsset = 'true';
    this.document.head.append(link);
    return link;
  }

  private waitForLink(link: HTMLLinkElement): Promise<void> {
    return new Promise((resolve, reject) => {
      link.addEventListener('load', () => resolve(), { once: true });
      link.addEventListener(
        'error',
        () => reject(new Error(`主题样式加载失败：${link.href}`)),
        { once: true },
      );
    });
  }

  private commitAttributes(manifest: ThemeAssetManifest): void {
    const root = this.document.documentElement;
    root.dataset.jishuyaTheme = manifest.id;
    root.dataset.vxeUiTheme = manifest.appearance;
    root.style.colorScheme = manifest.appearance;
    this.document.body.setAttribute('arco-theme', manifest.appearance === 'dark' ? 'dark' : 'light');
  }

  private removeLinks(links: HTMLLinkElement[]): void {
    links.forEach((link) => link.remove());
  }
}
