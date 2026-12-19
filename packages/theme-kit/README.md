# @jishuya-ui/theme-kit

为 Vue 3 项目提供 872 套主题。适合混用 Arco Design Vue、Naive UI、VXETable / VXE PC UI 的项目，也可以只给自有组件配色。

只使用一个组件库时，选择对应的单库版即可。[Arco](https://www.npmjs.com/package/@jishuya-ui/theme-arco) · [Naive UI](https://www.npmjs.com/package/@jishuya-ui/theme-naive) · [VXE](https://www.npmjs.com/package/@jishuya-ui/theme-vxe)

## 安装完整版

```sh
npm install @jishuya-ui/theme-kit
```

在项目根目录创建 `theme-kit.config.ts`。以下示例让 Arco 和 VXE 共用浅色、深色两套主题。

```ts
import { defineThemeKitConfig } from '@jishuya-ui/theme-kit/config';

export default defineThemeKitConfig({
  adapters: ['arco', 'vxe'],
  themes: ['light', 'dark'],
});
```

按项目需要调整 `adapters`。使用 Naive UI 时加入 `'naive'` 并[绑定 NConfigProvider](https://github.com/zd-Ethan/jishuya-theme-kit/blob/main/docs/USING-THEMES.md#naive-ui)。自有组件使用 `'semantic'`。省略 `adapters` 可同步全部样式。

## 同步并切换

```sh
npx jishuya-theme-kit sync
```

在浏览器端创建一个所有组件共用的实例。切换主题时，传入已同步的主题 ID。

```ts
import { ThemeRuntime } from '@jishuya-ui/theme-kit/runtime';

const theme = new ThemeRuntime({ assetBaseUrl: '/generated-themes' });
await theme.apply('dark');
```

需要开放全部主题时，将配置改为 `themes: 'all'` 并重新同步。升级或更改配置后，请将 `public/generated-themes/` 与应用一起部署。

[接入指南](https://github.com/zd-Ethan/jishuya-theme-kit/blob/main/docs/USING-THEMES.md) · [Vue 主题选择器](https://github.com/zd-Ethan/jishuya-theme-kit/tree/main/templates/theme-consumer)
