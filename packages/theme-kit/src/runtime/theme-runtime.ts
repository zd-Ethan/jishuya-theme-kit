import type { RuntimeThemeManifest, ThemeAppearance } from '../types';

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
    signal: AbortSignal,
  ) => void | Promise<void>;
}

interface LoadedThemeAssets {
  arcoBase?: HTMLStyleElement;
  styles: HTMLStyleElement[];
  manifest: RuntimeThemeManifest;
  naive?: NaiveThemeModule;
  hasArco: boolean;
  hasVxe: boolean;
}

/** 原子加载 Arco、语义、Naive 与 VXE 主题产物。 */
export class ThemeRuntime {
  private readonly document: Document;
  private readonly assetBaseUrl: string;
  private readonly storageKey?: string;
  private readonly onNaiveThemeChange?: ThemeRuntimeOptions['onNaiveThemeChange'];
  private activeAssets?: LoadedThemeAssets;
  private arcoSelectors?: Set<string>;
  private pending?: AbortController;
  private committing: Promise<void> = Promise.resolve();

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
  async apply(themeId: string): Promise<RuntimeThemeManifest> {
    // A → B → A 时也要取消 B，避免较慢的请求覆盖最后一次选择。
    this.pending?.abort();

    const request = new AbortController();
    this.pending = request;
    try {
      const assets = this.activeAssets?.manifest.id === themeId
        ? this.activeAssets
        : await this.loadAssets(themeId, request.signal);
      request.signal.throwIfAborted();
      // 资源并行下载，宿主回调串行提交，避免过期的异步回调覆盖后续主题。
      const commit = this.committing.then(() => this.commit(assets, request.signal));
      this.committing = commit.catch(() => undefined);
      await commit;
      return assets.manifest;
    } catch (error) {
      request.abort();
      throw error;
    } finally {
      if (this.pending === request) this.pending = undefined;
    }
  }

  /** 读取持久化主题 ID，不负责验证其是否存在。 */
  readStoredThemeId(): string | null {
    if (!this.storageKey) return null;
    return this.document.defaultView?.localStorage.getItem(this.storageKey) ?? null;
  }

  /** 卸载已提交资源并取消未完成请求，供宿主项目切回旧主题实现。 */
  reset(): void {
    this.pending?.abort();
    const previous = this.activeAssets;
    if (!previous) return;
    previous.arcoBase?.remove();
    this.arcoSelectors = undefined;
    this.removeStyles(previous.styles);
    this.activeAssets = undefined;

    const root = this.document.documentElement;
    root.removeAttribute('data-jishuya-theme');
    if (previous.hasVxe) root.removeAttribute('data-vxe-ui-theme');
    root.style.removeProperty('color-scheme');
    if (previous.hasArco) this.document.body.removeAttribute('arco-theme');
  }

  /** 宿主回调失败或被取代时恢复已生效的配色，重置后则交由宿主接管。 */
  private async commit(assets: LoadedThemeAssets, signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    if (assets === this.activeAssets) {
      // 路由懒加载可能在首次应用后插入默认样式，重复选择时只恢复层叠顺序。
      this.mountStyles(assets);
      return;
    }
    try {
      if (assets.naive) {
        await this.onNaiveThemeChange?.(assets.naive.default, assets.naive.appearance, signal);
      }
      signal.throwIfAborted();
    } catch (error) {
      const previous = this.activeAssets?.naive;
      if (assets.naive && previous) {
        await this.onNaiveThemeChange?.(previous.default, previous.appearance, new AbortController().signal);
      }
      throw error;
    }

    // 同步替换全部样式，避免同一帧内出现两套组件配色。
    this.mountStyles(assets);
    if (assets.arcoBase !== this.activeAssets?.arcoBase) this.activeAssets?.arcoBase?.remove();
    if (this.activeAssets) this.removeStyles(this.activeAssets.styles);
    this.commitAttributes(assets);
    this.activeAssets = assets;
    if (this.storageKey) {
      this.document.defaultView?.localStorage.setItem(this.storageKey, assets.manifest.id);
    }
  }

  /** 仅在遇到后加载的 Arco 样式时移动共享基底，保留其后业务样式的优先级。 */
  private mountStyles(assets: LoadedThemeAssets): void {
    const { arcoBase, styles } = assets;
    if (arcoBase !== this.activeAssets?.arcoBase) {
      this.arcoSelectors = undefined;
      if (arcoBase) this.document.head.append(arcoBase);
    } else if (arcoBase) {
      this.findLaterArcoStylesheet(arcoBase)?.after(arcoBase);
    }
    // Arco 基底的位置不应决定其他组件库和语义变量的优先级。
    if (assets !== this.activeAssets) this.document.head.append(...styles);
  }

  private findLaterArcoStylesheet(base: HTMLStyleElement): Element | undefined {
    // 只匹配直接声明的组件样式，排除 .toolbar .arco-btn 等业务容器内的局部覆盖。
    const arcoSelector = /^(?:\.arco-|(?:body)?\[arco-theme\b)/;
    for (let node = this.document.head.lastElementChild; node && node !== base; node = node.previousElementSibling) {
      if (node.hasAttribute('data-jishuya-theme-asset')) continue;
      if (!node.matches('style, link[rel~="stylesheet" i]')) continue;
      const sheet = (node as HTMLStyleElement | HTMLLinkElement).sheet;
      if (!sheet || sheet.disabled) continue;
      try {
        for (const rule of sheet.cssRules) {
          if (!('selectorText' in rule)) continue;
          const selector = String(rule.selectorText);
          if (!arcoSelector.test(selector)) continue;
          // 业务样式也可能以 .arco- 开头。仅在有候选规则时为当前共享基底建一次索引。
          if (!this.arcoSelectors) {
            this.arcoSelectors = new Set<string>();
            for (const original of base.sheet?.cssRules ?? []) {
              if ('selectorText' in original) this.arcoSelectors.add(String(original.selectorText));
            }
          }
          if (this.arcoSelectors.has(selector)) return node;
        }
      } catch {
        // 跨域样式表可能禁止读取规则，此时只识别路径明确标注 Arco 的资源。
        if (sheet.href && /[/.-]arco[.-]/i.test(sheet.href)) return node;
      }
    }
  }

  private async loadAssets(themeId: string, signal: AbortSignal): Promise<LoadedThemeAssets> {
    const base = `${this.assetBaseUrl}/${encodeURIComponent(themeId)}`;
    const manifestResponse = await fetch(`${base}/manifest.json`, { signal });
    if (!manifestResponse.ok) throw new Error(`主题清单加载失败：${manifestResponse.status}`);
    const manifest = (await manifestResponse.json()) as RuntimeThemeManifest;
    const assetNames = manifest.assets ?? {
      semantic: 'semantic.css',
      arco: 'arco.css',
      arcoVariables: 'arco-vars.less',
      naive: 'naive-overrides.mjs',
      naiveJson: '',
      naiveReport: 'naive-token-report.json',
      vxe: 'vxe-colors.css',
    };
    const naivePromise = assetNames.naiveJson
      ? fetch(`${base}/${assetNames.naiveJson}`, { signal }).then(async (response) => {
          if (!response.ok) throw new Error(`Naive 主题加载失败：${response.status}`);
          const payload = (await response.json()) as {
            appearance: ThemeAppearance;
            overrides: Record<string, unknown>;
          };
          return { appearance: payload.appearance, default: payload.overrides };
        })
      : assetNames.naive
        ? (import(/* @vite-ignore */ `${base}/${assetNames.naive}`) as Promise<NaiveThemeModule>)
        : undefined;
    const styleUrls = [assetNames.arco, assetNames.semantic, assetNames.vxe]
      .filter((file): file is string => Boolean(file))
      .map((file) => `${base}/${file}`);
    if (!naivePromise && !styleUrls.length) throw new Error('主题清单缺少可加载的资源。');

    const shared = assetNames.arco && manifest.arcoBase;
    const [naive, styles, arcoBase] = await Promise.all([
      naivePromise,
      Promise.all(styleUrls.map((url) => this.loadStyle(url, signal))),
      shared ? this.loadArcoBase(shared, signal) : undefined,
    ]);
    return { manifest, naive, styles, arcoBase, hasArco: !!assetNames.arco, hasVxe: !!assetNames.vxe };
  }

  /** 基底更新时与主题变量一起加载，全部成功后才替换旧节点。 */
  private async loadArcoBase(base: NonNullable<RuntimeThemeManifest['arcoBase']>, signal: AbortSignal) {
    const active = this.activeAssets;
    if (active?.arcoBase && active.manifest.arcoBase?.hash === base.hash) return active.arcoBase;
    const style = await this.loadStyle(this.assetBaseUrl + '/' + base.file, signal);
    style.dataset.jishuyaArcoBase = base.hash;
    return style;
  }

  private async loadStyle(url: string, signal: AbortSignal): Promise<HTMLStyleElement> {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`主题样式加载失败：${response.status} ${url}`);
    const style = this.document.createElement('style');
    style.dataset.jishuyaThemeAsset = 'true';
    style.textContent = await response.text();
    return style;
  }

  private removeStyles(styles: HTMLStyleElement[]): void {
    styles.forEach((style) => style.remove());
  }

  private commitAttributes({ manifest, hasArco, hasVxe }: LoadedThemeAssets): void {
    const root = this.document.documentElement;
    root.dataset.jishuyaTheme = manifest.id;
    if (hasVxe) root.dataset.vxeUiTheme = manifest.appearance;
    else if (this.activeAssets?.hasVxe) root.removeAttribute('data-vxe-ui-theme');
    root.style.colorScheme = manifest.appearance;
    if (hasArco) this.document.body.setAttribute('arco-theme', manifest.appearance);
    else if (this.activeAssets?.hasArco) this.document.body.removeAttribute('arco-theme');
  }
}
