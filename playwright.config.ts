import { defineConfig } from '@playwright/test';

// 独立于 Vite preview 的默认端口，避免误用旧构建产物。
const STUDIO_URL = 'http://127.0.0.1:4174';

export default defineConfig({
  testDir: './tests/visual',
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  expect: {
    timeout: 15_000,
  },
  outputDir: 'artifacts/playwright',
  reporter: 'line',
  use: {
    baseURL: STUDIO_URL,
    channel: 'chrome',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev --workspace @jishuya/theme-studio -- --port 4174 --strictPort',
    url: STUDIO_URL,
    timeout: 120_000,
  },
});
