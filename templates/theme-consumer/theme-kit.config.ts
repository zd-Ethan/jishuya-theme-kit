import { defineThemeKitConfig } from '@jishuya-ui/theme-kit/config';

export default defineThemeKitConfig({
  themes: 'all',
  outputDir: 'public/generated-themes',
  publicBaseUrl: '/generated-themes',
});
