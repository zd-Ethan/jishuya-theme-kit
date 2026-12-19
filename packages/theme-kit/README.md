# @jishuya-ui/theme-kit

0.2.0 包含 872 套主题。除 0.1.1 的 82 套外，新增 300 套 Stringers 品牌灵感主题和 490 套由移动风格适配的 PC 主题。可按 ID 或 40 个分类同步，也可以部署全部主题供用户选择。

## 安装

```powershell
npm install @jishuya-ui/theme-kit@0.2.0
```

## 配置

在业务项目根目录创建 `theme-kit.config.ts`。使用 `themes: 'all'` 将完整目录部署为静态资源。

```ts
import { defineThemeKitConfig } from '@jishuya-ui/theme-kit/config';

export default defineThemeKitConfig({
  themes: 'all',
  outputDir: 'public/generated-themes',
  publicBaseUrl: '/generated-themes',
});
```

若只需部分主题，可以继续使用 `themes: ['light', 'dark']`，或将上面的配置改为按分类和 ID 选择。

```ts
export default defineThemeKitConfig({
  categories: ['editorial-print', 'bold-graphic'],
  include: ['inspired-linear', 'stringers-brand-claude', 'stringers-mobile-oat-margin-light'],
});
```

`categories: ['dark']` 选择全部深色主题，`themes: ['dark']` 仅选择一套。分类、`include` 与 `themes` 数组取并集并自动去重。至少选择一个分类或主题，`themes: 'all'` 不能与 `categories` 或 `include` 同时使用。

## 同步资源

```powershell
npx jishuya-theme-kit sync
```

同步后部署 `public/generated-themes/`。在浏览器端读取一次 `catalog.json` 生成选项，直接从 `/runtime` 子入口创建运行时，避免从包根入口引入全部配方。

```ts
import { ThemeRuntime } from '@jishuya-ui/theme-kit/runtime';

const assetBaseUrl = '/generated-themes';
const response = await fetch(`${assetBaseUrl}/catalog.json`);
if (!response.ok) throw new Error('主题目录加载失败');
const { themes }: { themes: { id: string; name: string }[] } = await response.json();

const themeRuntime = new ThemeRuntime({ assetBaseUrl });
if (themes.length) await themeRuntime.apply(themes[0].id);
```

选择器显示 `themes` 中的 `name`，切换时调用 `themeRuntime.apply(id)`。运行时先取所选主题的清单，再并行加载三份 CSS 和 Naive overrides。资源加载失败时保留上一个已生效主题。只有明确退出 Theme Kit、切回宿主项目旧主题实现时才调用 `reset()`。

异步回调可通过第三个参数 `signal` 感知切换取消或重置。等待异步操作后，在写入状态前调用 `signal.throwIfAborted()`。

使用 Naive UI 时，给 `ThemeRuntime` 配置 `onNaiveThemeChange(overrides, appearance)` 回调。在回调中将 `overrides` 绑定到 `NConfigProvider` 的 `theme-overrides`，将 `theme` 设为深色时的 `darkTheme` 或浅色时的 `null`。

有[项目仓库](https://github.com/zd-Ethan/jishuya-theme-kit)访问权限时，可在 `templates/theme-consumer/` 中查看 Vue 模板。
