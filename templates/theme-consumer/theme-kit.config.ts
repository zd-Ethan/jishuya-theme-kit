import { defineThemeKitConfig } from '@jishuya-ui/theme-kit/config';

export default defineThemeKitConfig({
  themes: ['light', 'dark', 'inspired-linear'],
  outputDir: 'public/generated-themes',
  publicBaseUrl: '/generated-themes',
});
