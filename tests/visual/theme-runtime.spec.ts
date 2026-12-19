import { expect, test, type Page } from '@playwright/test';

import { openThemePreview, waitForTheme } from './theme-helpers';

/** 等待预览页确认本次请求，避免相同主题的旧 DOM 提前满足断言。 */
async function requestTheme(page: Page, themeId: string): Promise<string> {
  return page.evaluate((id) => new Promise<string>((resolve) => {
    function receive(event: MessageEvent): void {
      if (event.source !== window || event.data?.themeId !== id) return;
      if (!['theme:applied', 'theme:failed'].includes(event.data.type)) return;
      window.removeEventListener('message', receive);
      resolve(event.data.type);
    }
    window.addEventListener('message', receive);
    window.postMessage({ type: 'theme:apply', themeId: id }, '*');
  }), themeId);
}

test('首屏只请求当前主题，重复选择零请求，四个资源可并行加载', async ({ page }) => {
  const assets: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/generated-themes/')) assets.push(path);
  });
  await openThemePreview(page, 'light');
  expect(assets).toHaveLength(6);
  expect(assets.filter((path) => path.startsWith('/generated-themes/light/'))).toHaveLength(5);
  expect(assets).toContain('/generated-themes/arco-base.css');
  const shared = await page.locator('style[data-jishuya-arco-base]').elementHandle();
  expect(await requestTheme(page, 'light')).toBe('theme:applied');
  expect(assets).toHaveLength(6);

  // 拦住资源响应，确保任何一个资源都无需等待其余资源完成。
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/generated-themes/dark/*', async (route) => {
    if (!route.request().url().endsWith('manifest.json')) await gate;
    await route.continue();
  });
  const applied = requestTheme(page, 'dark');
  try {
    await expect.poll(() => assets.length, { timeout: 5000 }).toBe(11);
  } finally {
    release();
  }
  expect(await applied).toBe('theme:applied');
  await waitForTheme(page, 'dark');
  expect(assets.filter((url) => url.endsWith('arco-base.css'))).toHaveLength(1);
  expect(await shared?.evaluate((node) => node.isConnected)).toBe(true);
});

for (const file of ['manifest.json', 'naive-overrides.json', 'semantic.css', 'arco.css']) {
  test(`加载 ${file} 失败时保留当前主题，重试成功`, async ({ page }) => {
    await openThemePreview(page, 'light');
    await page.route(`**/generated-themes/dark/${file}`, (route) => route.fulfill({ status: 503 }), { times: 1 });
    expect(await requestTheme(page, 'dark')).toBe('theme:failed');
    await waitForTheme(page, 'light');
    await expect(page.locator('style[data-jishuya-theme-asset]')).toHaveCount(4);
    expect(await requestTheme(page, 'dark')).toBe('theme:applied');
    await waitForTheme(page, 'dark');
  });
}

test('工作台快速从 A 切到 B 再返回 A，取消 B 且不显示过期错误', async ({ page }) => {
  await page.goto('/?theme=light');
  const preview = page.locator('.theme-preview-frame');
  await expect(preview).toHaveAttribute('aria-busy', 'false');
  const pending = '**/generated-themes/slate-light/semantic.css';
  await page.route(pending, () => {});
  const requested = page.waitForRequest(pending);
  const cancelled = page.waitForEvent('requestfailed', (request) => request.url().endsWith('/slate-light/semantic.css'));
  const options = page.locator('.theme-option');
  await options.nth(1).click();
  await requested;
  await options.first().click();
  await cancelled;
  await expect(preview).toHaveAttribute('aria-busy', 'false');
  await expect(preview.getByRole('alert')).toHaveCount(0);
  await expect(page.frameLocator('iframe').locator('html')).toHaveAttribute('data-jishuya-theme', 'light');
});
