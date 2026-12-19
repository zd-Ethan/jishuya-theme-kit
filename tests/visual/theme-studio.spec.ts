import { writeFile } from 'node:fs/promises';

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
  test(`${viewport.id} 分类筛选取并集，可叠加来源和搜索并清空分类`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const categories = page.getByRole('group', { name: '按分类筛选' });
    const featured = categories.getByRole('button', { name: '精选', exact: true });
    const dark = categories.getByRole('button', { name: '深色', exact: true });
    const options = page.locator('.theme-option');
    const search = page.getByRole('searchbox');
    const featuredThemes = THEME_CATALOG.filter((theme) => theme.tags.includes('featured'));
    const union = THEME_CATALOG.filter((theme) =>
      theme.appearance === 'dark' || theme.tags.includes('featured'),
    );

    const total = page.locator('.theme-count');
    const list = page.locator('.theme-list');
    await expect(total).toHaveText(String(THEME_CATALOG.length));
    const initialCount = await options.count();
    expect(initialCount).toBeGreaterThan(0);
    expect(initialCount).toBeLessThan(THEME_CATALOG.length);
    await list.evaluate((element) => element.scrollTo(element.scrollWidth, element.scrollHeight));
    await expect.poll(() => options.count()).toBeGreaterThan(initialCount);
    await options.nth(initialCount).press('End');
    await expect(options.last()).toBeFocused();
    await expect(options.last()).toContainText(THEME_CATALOG.at(-1)!.shortName);
    await expect(options.last()).toBeInViewport();
    await featured.click();
    await expect(featured).toHaveAttribute('aria-pressed', 'true');
    await expect(total).toHaveText(`${featuredThemes.length} / ${THEME_CATALOG.length}`);
    await expect(options.first()).toBeInViewport();
    await expect(options).toHaveCount(initialCount);
    await dark.click();
    await expect(dark).toHaveAttribute('aria-pressed', 'true');
    await expect(total).toHaveText(`${union.length} / ${THEME_CATALOG.length}`);

    await page.getByRole('button', { name: 'Stringers', exact: true }).click();
    const stringersUnion = union.filter((theme) => theme.source === 'stringers');
    await expect(total).toHaveText(`${stringersUnion.length} / ${THEME_CATALOG.length}`);
    await search.fill('1password');
    await expect(options).toHaveCount(1);
    await expect(options).toContainText('1Password');
    await featured.click();
    await expect(page.getByText('没有匹配的主题')).toBeInViewport();
    await page.getByRole('button', { name: '清空分类' }).click();
    await expect(dark).toHaveAttribute('aria-pressed', 'false');
    await expect(options).toHaveCount(1);
    await expect(options).toBeInViewport();
    await search.clear();
    const stringersCount = THEME_CATALOG.filter((theme) => theme.source === 'stringers').length;
    await expect(total).toHaveText(`${stringersCount} / ${THEME_CATALOG.length}`);
    await page.getByRole('button', { name: '对比', exact: true }).click();
    await expect(page.locator('.selection-target button').last()).toBeInViewport();
    await expect(categories).toBeInViewport();
    await expect(options.first()).toBeInViewport();
  });

  test(`${themesUnderTest.length} 套主题在 ${viewport.id} 视口中通过组件矩阵检查`, async ({ page }, testInfo) => {
    test.setTimeout(Math.max(180_000, themesUnderTest.length * 500));
    const pageErrors: string[] = [];
    const requestFailures: string[] = [];
    const results = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('requestfailed', (request) => requestFailures.push(request.url()));

    await page.setViewportSize(viewport);
    if (isDebugEnabled) console.log(`[${viewport.id}] 打开 ${THEME_CATALOG[0]!.id}`);
    await openThemePreview(page, THEME_CATALOG[0]!.id);

    for (const theme of themesUnderTest) {
      if (isDebugEnabled) console.log(`[${viewport.id}] 切换 ${theme.id}`);
      if (theme.id !== THEME_CATALOG[0]!.id) await applyTheme(page, theme.id);
      if (isDebugEnabled) console.log(`[${viewport.id}] 审计 ${theme.id}`);
      const audit = await readPreviewAudit(page);
      results.push({ id: theme.id, ...audit });
      expect(audit.appearance, `${theme.id} 深浅色状态不一致`).toEqual(Array(4).fill(theme.appearance));
      expect(audit.activeStyles, `${theme.id} 样式缺失或残留`).toBe(4);
      expect(audit.tableRows, `${theme.id} 表格渲染异常`).toBe(6);
      expect(audit.checkedControls, `${theme.id} 对比度检查控件缺失`).toBeGreaterThanOrEqual(22);
      expect(audit.missingSections, `${theme.id} 缺少组件预览区`).toEqual([]);
      expect(audit.horizontalOverflow, `${theme.id} 在 ${viewport.id} 出现页面级横向溢出`).toBe(0);
      expect(audit.contrastFailures, `${theme.id} 存在对比度不足的控件`).toEqual([]);
    }
    const report = testInfo.outputPath(`${viewport.id}-themes.json`);
    await writeFile(report, JSON.stringify(results, null, 2));
    await testInfo.attach('逐主题检查结果', { path: report, contentType: 'application/json' });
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
