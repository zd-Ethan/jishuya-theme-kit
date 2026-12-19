# npm 包全量与按需主题接入

## 1. 推荐分发方式

本文适用于 0.4.0 的分包和完整包。相较 0.1.1 的 82 套主题，新增 300 套 Stringers 品牌灵感主题和 490 套由移动风格适配的 PC 主题，共 872 套。可以让用户选择全部主题，也可以只部署部分主题。

**只用 Arco、只用 Naive UI、只用 VXE 或只用自有组件都可以。** Vue 是必需依赖，组件库按项目需要安装。已有 Vue 3.5 项目只需加装主题包。

**按项目选择一个包即可。** 每个包都包含 872 套主题、同步命令和浏览器运行时。项目仍需安装自己使用的组件库。

| 项目使用的组件库 | 安装命令（四选一） | 默认加载的主题资源 |
|---|---|---|
| Arco Design Vue | `npm install @jishuya-ui/theme-arco@0.4.0` | Arco 共享样式和主题变量 |
| Naive UI | `npm install @jishuya-ui/theme-naive@0.4.0` | Naive 配色 JSON |
| VXETable / VXE PC UI | `npm install @jishuya-ui/theme-vxe@0.4.0` | VXE 颜色 CSS |
| 多个组件库或需要完整功能 | `npm install @jishuya-ui/theme-kit@0.4.0` | 三个库的主题和自有组件样式 |

下文以 Arco 为例。使用其他包时，将 `/config` 和 `/runtime` 前的包名一起替换为所安装的包名。Naive UI 还需绑定 `NConfigProvider`，VXE 项目保留原有基础样式。切换包时先移除旧包，避免同名 CLI 冲突，然后重新执行同步。

单库版不包含另外两个组件库的主题文件，默认无需配置 `adapters`。四个包都内置自有组件可用的 `--theme-*` 变量。需要在 Arco 项目里使用这些变量时，设置 `adapters: ['arco', 'semantic']` 即可。

完整版兼容旧配置。省略 `adapters` 会同步所有资源，设置 `adapters: ['arco', 'vxe']` 可只部署这两个库的运行时资源。`themes`、`categories` 和 `include` 控制部署哪些主题。浏览器只请求当前主题清单中列出的运行时文件。

本地验证时，在仓库根目录运行 `npm run pack:all`，从 `artifacts/npm/` 安装对应的 `.tgz`。

### 全量同步

在业务项目根目录创建 `theme-kit.config.ts`，或复制[消费模板](../templates/theme-consumer/README.md)。`themes: 'all'` 会将全部主题写入静态目录，增加同步和部署的文件量。浏览器按主题 ID 加载资源。

```ts
import { defineThemeKitConfig } from '@jishuya-ui/theme-arco/config';

export default defineThemeKitConfig({
  themes: 'all',
  outputDir: 'public/generated-themes',
  publicBaseUrl: '/generated-themes',
});
```

执行同步：

```powershell
npx jishuya-theme-kit sync
```

### 只同步部分主题

若已使用 `themes: ['light', 'dark', 'inspired-linear']` 等 ID 列表，升级后可保留配置。要按分类选择，请用 `categories` 指定[分类 ID](../packages/theme-kit/src/categories.ts)。40 个分类中，`light` 和 `dark` 分别匹配 452 套浅色主题和 420 套深色主题，其余分类匹配标签，例如 `featured` 匹配 189 套精选主题。

```ts
export default defineThemeKitConfig({
  categories: ['dark', 'featured'],
  include: ['light', 'stringers-brand-claude', 'stringers-mobile-oat-margin-light'],
  outputDir: 'public/generated-themes',
  publicBaseUrl: '/generated-themes',
});
```

该配置会同步全部深色主题、全部精选主题和指定的三套主题。`include` 中的 `light` 仅选择 ID 为 `light` 的一套主题。

- 使用分类时，`themes` 数组、`categories` 和 `include` 取并集，按包内目录顺序输出。重复命中同一主题只同步一次。
- 仅指定 ID 时，先按 `themes` 数组顺序，再按 `include` 顺序，保留每个 ID 首次出现的位置。三个选择字段中至少一个非空。
- 同步全部主题时单独使用 `themes: 'all'`，不能同时指定 `categories` 或 `include`。

### 校验与部署

可先用 `npx jishuya-theme-kit sync --dry-run` 校验选择和资源，不写入文件。正式同步会校验清单和 SHA-256，生成所选目录和 `catalog.json` 后清理上次同步的过期资源。

从旧版升级时请重新执行同步，并将新版运行时和新资源一起部署。手动加载 CSS 的项目必须先读取根目录的 `manifest.arcoBase.file` 指向的样式，再加载主题子目录下的 `manifest.assets.arco`。仅使用 Naive UI 或 VXE 时无需部署这两个文件。

```text
/generated-themes/catalog.json
/generated-themes/arco-base.[hash].css
/generated-themes/light/manifest.json
/generated-themes/light/arco.[hash].css
```

推荐在业务项目中增加显式脚本，并通过 `predev:*`、`prebuild:*` 或 CI 调用：

```json
{
  "scripts": {
    "theme:sync": "jishuya-theme-kit sync"
  }
}
```

不要在 `postinstall` 中自动修改业务项目。同步应是显式构建步骤，便于审查输出和排查 CI 问题。不要手动改写 manifest 与哈希文件名。

## 2. 动态切换

选择器只需读取同步后的 `catalog.json`，用 `themes` 中的 `id` 和 `name` 生成选项，按 `appearance` 和 `tags` 筛选。避免从包根入口导入 `themeCatalog` 或 `allThemes`，以免打包全量配方。

### 通用接入

以下代码在浏览器中初始化一次，不导入任何组件库。只用 Arco、VXE 或自有组件时，可以直接使用这段代码。使用 Naive UI 时，按下文补充回调和 Provider。

```ts
import { ThemeRuntime } from '@jishuya-ui/theme-arco/runtime';

const assetBaseUrl = '/generated-themes';
const themeRuntime = new ThemeRuntime({
  assetBaseUrl,
  storageKey: 'my-project-theme',
});

const response = await fetch(`${assetBaseUrl}/catalog.json`);
if (!response.ok) throw new Error('主题目录加载失败');
const { themes }: { themes: { id: string; name: string }[] } = await response.json();
const storedId = themeRuntime.readStoredThemeId();
const initial = themes.find(({ id }) => id === storedId) ?? themes[0];
if (initial) await themeRuntime.apply(initial.id);
```

用户切换时调用 `await themeRuntime.apply(themeId)`。混用多个库时复用同一个运行时。切换无需重复请求目录。

只用 Arco 时，浏览器首次读取 `manifest.json`、共享样式和当前主题变量。使用同一个 `ThemeRuntime` 切换主题时只需读取新清单和变量。只用 Naive UI 时，读取清单和配色 JSON。混用时并行请求所选资源。切换适配器后重新同步，CLI 会清理上次清单记录的过期文件。

### 只用 Arco Design Vue

保留已有的 Arco 组件注册。运行时注入共享样式和主题变量并同步 `body[arco-theme]`，无须添加 Provider 或导入其他适配器。

### 只用 VXETable / VXE PC UI

保留 VXE 组件注册和基础样式。运行时同步根元素的 `data-vxe-ui-theme` 并覆盖颜色。使用 VXETable 和 VXE PC UI 的项目保留以下导入，只有 VXE PC UI 时只需第一行。

```ts
import 'vxe-pc-ui/lib/style.css';
import 'vxe-table/lib/style.css';
```

### 使用 Naive UI（单独使用或混用）

将通用示例中 `const response` 之前的部分替换为以下代码。只需创建一个运行时。

```ts
import { computed, shallowRef } from 'vue';
import { darkTheme, type GlobalThemeOverrides } from 'naive-ui';

import { ThemeRuntime } from '@jishuya-ui/theme-naive/runtime';

const isDark = shallowRef(false);
const naiveOverrides = shallowRef<GlobalThemeOverrides>({});
const naiveTheme = computed(() => (isDark.value ? darkTheme : null));

const assetBaseUrl = '/generated-themes';
const themeRuntime = new ThemeRuntime({
  assetBaseUrl,
  storageKey: 'my-project-theme',
  onNaiveThemeChange(overrides, appearance) {
    naiveOverrides.value = overrides as GlobalThemeOverrides;
    isDark.value = appearance === 'dark';
  },
});
```

在根组件中从 `naive-ui` 导入 `NConfigProvider`，用它包住需要换肤的组件。已有 Provider 的项目直接绑定两个属性。

```vue
<NConfigProvider :theme="naiveTheme" :theme-overrides="naiveOverrides">
  <RouterView />
</NConfigProvider>
```

如果使用 Naive UI 2.44.1 并开启依赖声明文件检查时出现 `Cannot find module 'katex'`，可执行 `npm install -D @types/katex` 补齐类型。主题切换本身无需加载公式渲染器。

## 3. 与旧主题并行试用

已有项目先增加默认关闭的功能开关，不要在同一次修改中删除旧实现：

```ts
try {
  await themeRuntime.apply(themeId);
} catch (error) {
  if (!(error instanceof DOMException && error.name === 'AbortError')) {
    console.warn('主题切换未完成。', error);
  }
}
```

如果 `onNaiveThemeChange` 需要等待异步操作，可接收第三个参数 `signal`，在写入状态前调用 `signal.throwIfAborted()`，防止重置后回写旧状态。回调应允许重复应用同一配色，切换中断或失败时可能需要用上一套配色恢复。

连续切换时，新请求会取消上一次未完成的加载。重复选择当前主题会复用已生效的资源。`apply()` 加载失败时会保留原主题。如果产品策略要求明确退出 Theme Kit 并切回旧实现，再调用 `reset()`，由宿主清空 Naive overrides，然后让旧实现恢复自身的 CSS 变量、Arco 明暗属性、VXE 明暗和桌面窗口主题。

灰度期验证启动恢复、URL 与本地存储优先级、浅深切换、连续快速切换和资源 404。按项目实际使用的库检查 Naive Provider、Arco 弹层或 VXE 表格状态。

## 4. 固定单主题

完全不需要切换时，将配置中的 `themes` 设为单元素数组，并在应用启动时固定调用一次运行时。这样仍保留 manifest、哈希校验边界和 Naive Provider 回调：

```ts
await themeRuntime.apply('light');
```

## 5. 项目组件约定

项目自有组件只使用 `semantic.[hash].css` 中的 `--theme-*` 变量，不直接依赖 Arco、Naive 或 VXE 的私有变量。组件库变量分别由适配器负责，避免组件库升级时业务 CSS 跟着大面积修改。

VXETable 只消费 `vxe-colors.[hash].css` 中的颜色变量。业务项目不要从主题 Recipe 派生 VXE 圆角、边框宽度、行高、间距、尺寸或阴影。

## 6. 上线与回退

1. 在构建前执行 `npx jishuya-theme-kit sync`。先部署静态目录，再发布引用这些资源的应用版本。
2. 保留旧主题入口开关，至少经过一个稳定版本后再删除。
3. 本地存储和 URL 保存稳定主题 ID，不保存资源路径或版本化文件名。
4. 监控资源加载失败，并确保失败后页面仍有完整旧主题。

Clip 的具体边界见 [CLIP-COMPATIBILITY.md](CLIP-COMPATIBILITY.md)。

## 7. 维护者视觉验收

以下命令在 Theme Kit 仓库根目录运行。组件库升级后先提取变量目录并审查差异。单独运行视觉检查或直接执行包含它的完整验收。

```powershell
# 生成主题，并在三个视口切换全部 872 套主题。
npm run check:visual

# 构建、发布导出、哈希校验和浏览器门禁的完整聚合命令。
npm run check:phase-three
```

每个视口的逐主题报告位于 `artifacts/playwright/` 下对应测试目录的 `desktop-themes.json`、`tablet-themes.json` 或 `mobile-themes.json`。再次测试会刷新输出目录。

需要形成可归档截图时再执行：

```powershell
npm run capture:visual-baselines
```

该命令生成桌面、平板和手机共 2,616 张全页 PNG，并在 `artifacts/theme-baselines/manifest.json` 记录文件路径和 SHA-256。`artifacts/` 默认不提交 Git，发布流水线应将它作为独立构建产物保存。浏览器检查默认使用本机 Chrome。
