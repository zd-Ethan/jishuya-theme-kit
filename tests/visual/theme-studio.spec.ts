import { expect, test } from '@playwright/test';

import {
  applyTheme,
  openThemePreview,
  PREVIEW_VIEWPORTS,
  readPreviewAudit,
  THEME_CATALOG,
} from './theme-helpers';

const themeTestLimit = Number(process.env.THEME_TEST_LIMIT ?? THEME_CATALOG.length);
const themesUnderTest = THEME_CATALOG.slice(0, themeTestLimit);
const isDebugEnabled = process.env.THEME_TEST_DEBUG === '1';

for (const viewport of PREVIEW_VIEWPORTS) {
  test(`82 套主题在 ${viewport.id} 视口中通过组件矩阵检查`, async ({ page }) => {
    const pageErrors: string[] = [];
    const requestFailures: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('requestfailed', (request) => requestFailures.push(request.url()));

    await page.setViewportSize(viewport);
    if (isDebugEnabled) console.log(`[${viewport.id}] 打开 ${THEME_CATALOG[0]!.id}`);
    await openThemePreview(page, THEME_CATALOG[0]!.id);

    for (const theme of themesUnderTest) {
      if (isDebugEnabled) console.log(`[${viewport.id}] 切换 ${theme.id}`);
      await applyTheme(page, theme.id);
      if (isDebugEnabled) console.log(`[${viewport.id}] 审计 ${theme.id}`);
      const audit = await readPreviewAudit(page);
      expect(audit.missingSections, `${theme.id} 缺少组件预览区`).toEqual([]);
      expect(audit.horizontalOverflow, `${theme.id} 在 ${viewport.id} 出现页面级横向溢出`).toBe(0);
      expect(audit.contrastFailures, `${theme.id} 存在不可读的实色按钮`).toEqual([]);
    }
    if (isDebugEnabled) console.log(`[${viewport.id}] 完成`);

    expect(pageErrors, '预览过程中不应产生页面脚本错误').toEqual([]);
    expect(requestFailures, '预览过程中不应出现资源加载失败').toEqual([]);
  });
}

test('关键浮层和表格交互保留在主题预览中', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openThemePreview(page, 'inspired-linear');

  const arcoSection = page.getByTestId('arco-preview-section');
  await arcoSection.getByRole('button', { name: '悬浮提示' }).hover();
  await expect(page.locator('.arco-tooltip-content')).toContainText('预览 iframe');

  await arcoSection.getByRole('button', { name: '打开弹窗' }).click();
  await expect(page.locator('.arco-modal')).toBeVisible();
  await page.locator('.arco-modal-close-btn').click();

  const naiveSection = page.getByTestId('naive-preview-section');
  await naiveSection.getByRole('button', { name: '气泡卡片' }).click();
  await expect(page.locator('.n-popover')).toContainText('官方变量基线');

  const vxeSection = page.getByTestId('vxe-preview-section');
  await expect(vxeSection.locator('.vxe-body--row')).toHaveCount(6);
  await expect(vxeSection.getByText('已通过').first()).toBeVisible();
});

test('胶囊输入框不会影响多行输入框圆角', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openThemePreview(page, 'inspired-apple');

  const inputRadius = await page.locator('.arco-input-wrapper').first().evaluate((element) =>
    getComputedStyle(element).borderRadius,
  );
  const textareaRadius = await page.getByTestId('arco-textarea').evaluate((element) =>
    getComputedStyle(element).borderRadius,
  );

  expect(inputRadius).toBe('9999px');
  expect(textareaRadius).toBe('8px');
});
