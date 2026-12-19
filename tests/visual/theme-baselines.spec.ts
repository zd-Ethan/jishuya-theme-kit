import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { test } from '@playwright/test';

import {
  applyTheme,
  openThemePreview,
  PREVIEW_VIEWPORTS,
  THEME_CATALOG,
} from './theme-helpers';

// 已逐项输出基线图，避免追踪文件再重复收集整套样式和截图。
test.use({ trace: 'off' });

test(`生成 ${THEME_CATALOG.length} 套主题的三视口截图基线`, async ({ page }) => {
  test.setTimeout(30 * 60 * 1000);
  const outputRoot = path.resolve('artifacts/theme-baselines');
  const manifest: Array<{
    themeId: string;
    viewport: string;
    file: string;
    sha256: string;
  }> = [];

  for (const viewport of PREVIEW_VIEWPORTS) {
    await page.setViewportSize(viewport);
    await openThemePreview(page, THEME_CATALOG[0]!.id);
    const viewportDirectory = path.join(outputRoot, viewport.id);
    await mkdir(viewportDirectory, { recursive: true });

    for (const theme of THEME_CATALOG) {
      if (theme.id !== THEME_CATALOG[0]!.id) await applyTheme(page, theme.id);
      const fileName = `${theme.id}.png`;
      const screenshot = await page.screenshot({
        animations: 'disabled',
        fullPage: true,
        path: path.join(viewportDirectory, fileName),
      });
      manifest.push({
        themeId: theme.id,
        viewport: viewport.id,
        file: `${viewport.id}/${fileName}`,
        sha256: createHash('sha256').update(screenshot).digest('hex'),
      });
    }
  }

  await writeFile(
    path.join(outputRoot, 'manifest.json'),
    `${JSON.stringify({ generatedAt: new Date().toISOString(), entries: manifest }, null, 2)}\n`,
    'utf8',
  );
});
