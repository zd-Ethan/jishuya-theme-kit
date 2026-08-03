# @jishuya-ui/theme-kit

Jishuya Theme Kit 的运行时、类型、主题目录与 82 套预构建主题资源。

## 安装

```powershell
npm install @jishuya-ui/theme-kit
```

## 配置

在业务项目根目录创建 `theme-kit.config.ts`：

```ts
import { defineThemeKitConfig } from '@jishuya-ui/theme-kit/config';

export default defineThemeKitConfig({
  themes: ['light', 'dark', 'inspired-linear'],
  outputDir: 'public/generated-themes',
  publicBaseUrl: '/generated-themes',
});
```

`themes` 也可以设置为 `'all'`。npm 安装包包含全部主题，但同步命令只会复制配置启用的主题。

## 同步资源

```powershell
npx jishuya-theme-kit sync
```

同步结果包含所选主题目录和 `catalog.json`。应用使用 `ThemeRuntime` 按主题 ID 加载资源，不会一次加载全部 CSS。

```ts
import { ThemeRuntime } from '@jishuya-ui/theme-kit/runtime';

const themeRuntime = new ThemeRuntime({
  assetBaseUrl: '/generated-themes',
});

await themeRuntime.apply('inspired-linear');
```

`apply()` 加载失败时会保留上一个已生效主题。只有明确退出 Theme Kit、切回宿主项目旧主题实现时才调用 `reset()`。

完整架构、Naive Provider 和失败回退说明见项目仓库：
[github.com/zd-Ethan/jishuya-theme-kit](https://github.com/zd-Ethan/jishuya-theme-kit)。
