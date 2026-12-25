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

for (const { file, radius } of [
  { file: 'es/button/style/index.css', radius: '5px' },
  { file: 'dist/arco.css', radius: '2px' },
]) {
  test(`后加载 Arco ${file} 后切回 Apple 恢复胶囊样式`, async ({ page }) => {
    await openThemePreview(page, 'inspired-apple');
    const button = page.getByTestId('arco-preview-section').getByRole('button', { name: '新建主题' });
    const shared = await page.locator('style[data-jishuya-arco-base]').elementHandle();
    await expect(button).toHaveCSS('height', '36px');
    await expect(button).toHaveCSS('border-radius', '9999px');

    // 模拟路由进入后按需引入组件库默认样式。
    await page.addStyleTag({ path: `node_modules/@arco-design/web-vue/${file}` });
    await expect(button).toHaveCSS('border-radius', radius);
    expect(await requestTheme(page, 'dark')).toBe('theme:applied');
    expect(await requestTheme(page, 'inspired-apple')).toBe('theme:applied');
    await expect(button).toHaveCSS('height', '36px');
    await expect(button).toHaveCSS('border-radius', '9999px');
    await expect(button).toHaveCSS('background-color', 'rgb(0, 102, 204)');
    expect(await shared?.evaluate((node) => node.isConnected)).toBe(true);
  });
}

test('重新应用当前主题时恢复后加载的样式顺序，不重复请求资源', async ({ page }) => {
  await openThemePreview(page, 'inspired-apple');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/generated-themes/')) requests.push(request.url());
  });
  const button = page.getByTestId('arco-preview-section').getByRole('button', { name: '新建主题' });
  await page.route('**/late.css', (route) => route.fulfill({
    contentType: 'text/css', body: '.arco-btn-size-medium { height: 32px; }',
  }));
  await page.addStyleTag({ url: '/late.css' });
  // 同一条路由随后注入的业务样式仍应覆盖 Arco 自带的 normalize.css。
  await page.addStyleTag({ content: 'h1 { margin: 0; } .toolbar .arco-btn { margin: 4px; }' });
  await page.evaluate(() => document.body.append(document.createElement('h1')));
  const title = page.locator('body > h1');
  await expect(button).toHaveCSS('height', '32px');
  expect(await requestTheme(page, 'inspired-apple')).toBe('theme:applied');
  await expect(button).toHaveCSS('height', '36px');
  await expect(page.locator('style[data-jishuya-theme-asset]')).toHaveCount(4);
  expect(requests).toEqual([]);
  await expect(title).toHaveCSS('margin-top', '0px');
  expect(await requestTheme(page, 'dark')).toBe('theme:applied');
  await expect(title).toHaveCSS('margin-top', '0px');
});

test('路由依次加载 Arco 和 VXE 默认样式后重选与切换都保留主题色', async ({ page }) => {
  await openThemePreview(page, 'inspired-apple');
  const button = page.locator('.vxe-button.theme--primary');
  await page.addStyleTag({ path: 'node_modules/@arco-design/web-vue/es/button/style/index.css' });
  await page.addStyleTag({ path: 'node_modules/vxe-table/lib/style.css' });
  await expect(button).toHaveCSS('background-color', 'rgb(0, 102, 204)');
  for (const [id, background] of [
    ['inspired-apple', 'rgb(0, 102, 204)'], ['dark', 'rgb(80, 227, 194)'],
  ] as const) {
    expect(await requestTheme(page, id)).toBe('theme:applied');
    expect.soft(await button.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(background);
  }
});

test('业务自定义的 arco 前缀类不会使共享基底覆盖页面样式', async ({ page }) => {
  await openThemePreview(page, 'inspired-apple');
  await page.addStyleTag({ content: 'h1 { margin: 0 } .arco-toolbar { display: flex }' });
  await page.evaluate(() => document.body.append(document.createElement('h1')));
  const title = page.locator('body > h1');
  await expect(title).toHaveCSS('margin-top', '0px');
  expect(await requestTheme(page, 'inspired-apple')).toBe('theme:applied');
  expect(await title.evaluate((element) => getComputedStyle(element).marginTop)).toBe('0px');
});

test('只后加载 VXE 样式时重选当前主题也恢复按钮主色', async ({ page }) => {
  await openThemePreview(page, 'inspired-apple');
  await page.addStyleTag({ path: 'node_modules/vxe-table/lib/style.css' });
  expect(await requestTheme(page, 'inspired-apple')).toBe('theme:applied');
  const button = page.locator('.vxe-button.theme--primary');
  expect(await button.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgb(0, 102, 204)');
});

test('工作台点击已选主题恢复预览，不重建 iframe', async ({ page }) => {
  await page.goto('/?theme=inspired-apple');
  const frame = page.frameLocator('iframe');
  const button = frame.getByTestId('arco-preview-section').getByRole('button', { name: '新建主题' });
  await expect(button).toHaveCSS('height', '36px');
  const style = await frame.locator('head').evaluateHandle((head) => {
    const late = document.createElement('style');
    late.textContent = '.arco-btn-size-medium { height: 32px; }';
    head.append(late);
    return late;
  });
  await expect(button).toHaveCSS('height', '32px');
  await page.getByRole('searchbox').fill('inspired-apple');
  await page.locator('.theme-option.active').click();
  await expect(button).toHaveCSS('height', '36px');
  expect(await style.evaluate((node) => node.isConnected)).toBe(true);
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
