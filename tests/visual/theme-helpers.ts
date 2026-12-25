import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { Page } from '@playwright/test';
import type { ThemeCatalogItem } from '@jishuya-ui/theme-kit';

export interface PreviewViewport {
  id: 'desktop' | 'tablet' | 'mobile';
  width: number;
  height: number;
}

export const PREVIEW_VIEWPORTS: PreviewViewport[] = [
  { id: 'desktop', width: 1440, height: 900 },
  { id: 'tablet', width: 1024, height: 768 },
  { id: 'mobile', width: 390, height: 844 },
];

const themeCatalogFile = JSON.parse(
  readFileSync(path.resolve('public/generated-themes/catalog.json'), 'utf8'),
) as { schemaVersion: number; themes: ThemeCatalogItem[] };

export const THEME_CATALOG = themeCatalogFile.themes;

/** 等待主题运行时完成全部资源的原子切换。 */
export async function waitForTheme(page: Page, themeId: string): Promise<void> {
  await page.waitForFunction((id) => {
    const root = document.documentElement;
    return root.dataset.jishuyaTheme === id &&
      document.querySelector('.preview-shell')?.getAttribute('aria-busy') === 'false' &&
      getComputedStyle(root).getPropertyValue('--theme-id').trim() === `'${id}'`;
  }, themeId, { timeout: 15_000 });
  // 等待新主题绘制后再审计组件和截图。
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
}

/** 打开独立预览页并等待首个主题加载完成。 */
export async function openThemePreview(page: Page, themeId: string): Promise<void> {
  await page.goto(`/preview.html?theme=${encodeURIComponent(themeId)}`);
  // 只在测试页禁用组件库的颜色过渡，避免采样到切换中的过渡色。
  await page.addStyleTag({ content: '#app *, #app *::before, #app *::after { transition: none !important; }' });
  await waitForTheme(page, themeId);
}

/** 在同一个预览页内切换主题，复用浏览器缓存与运行时路径。 */
export async function applyTheme(page: Page, themeId: string): Promise<void> {
  await page.evaluate((nextThemeId) => {
    window.postMessage({ type: 'theme:apply', themeId: nextThemeId }, '*');
  }, themeId);
  await waitForTheme(page, themeId);
}

/** 核对矩阵结构、页面溢出和组件最终渲染的文字对比度。 */
export async function readPreviewAudit(page: Page): Promise<{
  appearance: string[];
  activeStyles: number;
  tableRows: number;
  checkedControls: number;
  horizontalOverflow: number;
  missingSections: string[];
  contrastFailures: Array<{
    label: string;
    ratio: number;
    foreground: string;
    background: string;
  }>;
}> {
  return page.evaluate(() => {
    interface RgbaColor {
      red: number;
      green: number;
      blue: number;
      alpha: number;
    }

    function parseColor(value: string): RgbaColor {
      const channels = value.match(/[\d.]+/g)?.map(Number);
      if (!channels || channels.length < 3) {
        return { red: 0, green: 0, blue: 0, alpha: 0 };
      }
      return {
        red: channels[0]!,
        green: channels[1]!,
        blue: channels[2]!,
        alpha: channels[3] ?? 1,
      };
    }

    function compositeColor(foreground: RgbaColor, background: RgbaColor): RgbaColor {
      const alpha = foreground.alpha + background.alpha * (1 - foreground.alpha);
      if (alpha === 0) return { red: 0, green: 0, blue: 0, alpha: 0 };
      const mixChannel = (foregroundValue: number, backgroundValue: number) =>
        (foregroundValue * foreground.alpha +
          backgroundValue * background.alpha * (1 - foreground.alpha)) /
        alpha;
      return {
        red: mixChannel(foreground.red, background.red),
        green: mixChannel(foreground.green, background.green),
        blue: mixChannel(foreground.blue, background.blue),
        alpha,
      };
    }

    function resolveBackground(element: HTMLElement): RgbaColor {
      const layers: RgbaColor[] = [];
      let current: HTMLElement | null = element;
      while (current) {
        layers.push(parseColor(getComputedStyle(current).backgroundColor));
        current = current.parentElement;
      }
      return layers
        .reverse()
        .reduce(
          (background, foreground) => compositeColor(foreground, background),
          { red: 255, green: 255, blue: 255, alpha: 1 },
        );
    }

    function luminance(color: RgbaColor): number {
      const channels = [color.red, color.green, color.blue].map((channel) => {
        const normalized = channel / 255;
        return normalized <= 0.04045
          ? normalized / 12.92
          : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
    }

    function contrastRatio(foreground: RgbaColor, background: RgbaColor): number {
      const foregroundLuminance = luminance(foreground);
      const backgroundLuminance = luminance(background);
      const lighter = Math.max(foregroundLuminance, backgroundLuminance);
      const darker = Math.min(foregroundLuminance, backgroundLuminance);
      return (lighter + 0.05) / (darker + 0.05);
    }

    const requiredSections = [
      'arco-preview-section',
      'naive-preview-section',
      'vxe-preview-section',
    ];
    const missingSections = requiredSections.filter((testId) => {
      const element = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
      return !element || element.getBoundingClientRect().height < 200;
    });
    const controls = [
      ...document.querySelectorAll<HTMLElement>(
        [
          '[data-contrast-check]', '[data-surface-contrast-check]',
          '.preview-path', '.theme-facts dt', '.theme-facts dd',
          '.arco-section .arco-btn-outline', '.arco-section .arco-btn-text',
          '.arco-section .arco-link', '.arco-section .arco-tag',
          '.arco-alert-title', '.arco-alert-content',
          '.n-tag__content', '.n-form-item-feedback__line',
          '.n-alert-body__title', '.n-alert-body__content',
          '.vxe-button.theme--primary', '.vxe-button.theme--danger',
        ].join(','),
      ),
    ];
    const placeholders = [...document.querySelectorAll<HTMLElement>(
      '.arco-section .arco-input[placeholder], .arco-section .arco-textarea[placeholder]',
    )];
    if (!placeholders.length) throw new Error('缺少 Arco 占位文字样例');
    const contrastFailures = [...controls, ...placeholders]
      .map((element, index) => {
        const pseudo = index >= controls.length ? '::placeholder' : '';
        const style = getComputedStyle(element, pseudo || null);
        const background = resolveBackground(element);
        const foreground = compositeColor(parseColor(style.color), background);
        return {
          label: `${element.className}${pseudo} ${element.textContent?.trim()}`,
          ratio: contrastRatio(foreground, background),
          foreground: style.color,
          background: `rgb(${background.red}, ${background.green}, ${background.blue})`,
        };
      })
      .filter((result) => result.ratio < 4.5);

    const root = document.documentElement;
    return {
      appearance: [
        root.style.colorScheme,
        root.dataset.vxeUiTheme ?? '',
        document.body.getAttribute('arco-theme') ?? '',
        document.querySelector('.theme-facts dd')?.textContent === '深色' ? 'dark' : 'light',
      ],
      activeStyles: document.querySelectorAll('style[data-jishuya-theme-asset]').length,
      tableRows: document.querySelectorAll('[data-testid="vxe-preview-section"] .vxe-body--row').length,
      checkedControls: controls.length + placeholders.length,
      horizontalOverflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      missingSections,
      contrastFailures,
    };
  });
}
