# 单主题复制与项目接入

## 1. 推荐分发方式

业务项目只部署实际启用主题的生成目录，不复制 82 套主题源码、官方变量目录或 Studio。主题需要调整时，在本仓库修改 Recipe、重新生成，再同步静态产物。

例如只生成三套主题：

```powershell
$env:THEMES='light,dark,inspired-linear'
npm run generate:themes
npm run export:themes
```

开发联调可以从 `public/generated-themes/` 同步；发布或跨项目复制建议先执行 `npm run export:themes`，再从 `generated/release/themes/` 同步到目标项目的静态资源目录，例如 `public/themes/`。发布资源中的文件名带内容哈希，运行时以 manifest 为准：

```text
/themes/light/manifest.json
/themes/light/arco.css
/themes/light/semantic.css
/themes/light/naive-overrides.mjs
/themes/light/naive-overrides.json
/themes/light/vxe-colors.css
```

发布目录中的 `arco.css`、`semantic.css` 等示例名会被替换为带哈希的实际文件名，不能在目标项目中手动改名或只复制其中一部分。

主题包和静态资源可以分别发布，但两者必须来自同一构建版本。不要让新 Recipe 目录配旧 CSS 产物。完整发布验收命令为 `npm run check:phase-three`。

## 2. 动态切换

在使用 Naive UI 的 Vue 根组件保留响应式 overrides 和明暗主题：

```ts
import { darkTheme, type GlobalThemeOverrides } from 'naive-ui';
import { computed, ref } from 'vue';

import { ThemeRuntime } from '@jishuya/theme-kit/runtime';

const appearance = ref<'light' | 'dark'>('light');
const naiveOverrides = ref<GlobalThemeOverrides>({});
const naiveTheme = computed(() => (appearance.value === 'dark' ? darkTheme : null));

const themeRuntime = new ThemeRuntime({
  assetBaseUrl: '/themes',
  storageKey: 'my-project-theme',
  onNaiveThemeChange(overrides, nextAppearance) {
    naiveOverrides.value = overrides as GlobalThemeOverrides;
    appearance.value = nextAppearance;
  },
});

await themeRuntime.apply('light');
```

模板中的 `NConfigProvider` 使用这两个值：

```vue
<NConfigProvider :theme="naiveTheme" :theme-overrides="naiveOverrides">
  <App />
</NConfigProvider>
```

未使用 Naive UI 的项目可以省略 Provider 和 `onNaiveThemeChange`。包的 Naive 入口是可选的，不应为了主题运行时强制安装 Naive UI。

## 3. 与旧主题并行试用

已有项目先增加默认关闭的功能开关，不要在同一次修改中删除旧实现：

```ts
try {
  await themeRuntime.apply(themeId);
} catch (error) {
  themeRuntime.reset();
  applyLegacyTheme(themeId);
  console.warn('新主题资源加载失败，已回退旧实现。', error);
}
```

`reset()` 会卸载 Theme Kit 创建的 stylesheet、清理主题属性并通知宿主清空 Naive overrides。旧实现随后负责恢复自身的 CSS 变量、Arco 明暗属性、VXE 明暗和桌面窗口主题。

灰度期至少验证：启动恢复、URL 与本地存储优先级、浅深切换、连续快速切换、资源 404、Naive Provider、Arco 弹层和 VXE 表格状态。

## 4. 固定单主题

完全不需要切换时，可以直接加载 `semantic.css`、`arco.css` 和 `vxe-colors.css`。Naive UI 仍通过动态导入读取 overrides：

```ts
const themeModule = await import(/* @vite-ignore */ '/themes/light/naive-overrides.mjs');
const naiveOverrides = themeModule.default;
```

深色固定主题还要设置与运行时相同的属性：

```ts
document.documentElement.dataset.jishuyaTheme = 'dark';
document.documentElement.dataset.vxeUiTheme = 'dark';
document.documentElement.style.colorScheme = 'dark';
document.body.setAttribute('arco-theme', 'dark');
```

## 5. 项目组件约定

项目自有组件只使用 `semantic.css` 中的 `--theme-*` 变量，不直接依赖 Arco、Naive 或 VXE 的私有变量。组件库变量分别由适配器负责，避免组件库升级时业务 CSS 跟着大面积修改。

VXETable 只消费 `vxe-colors.css` 中的颜色变量。业务项目不要从主题 Recipe 派生 VXE 圆角、边框宽度、行高、间距、尺寸或阴影。

## 6. 上线与回退

1. 先部署新主题静态目录，再发布引用这些资源的应用版本。
2. 保留旧主题入口开关，至少经过一个稳定版本后再删除。
3. 本地存储和 URL 保存稳定主题 ID，不保存资源路径或版本化文件名。
4. 监控资源加载失败，并确保失败后页面仍有完整旧主题。
5. 组件库升级后先提取变量目录、审查 diff，再运行 `npm run check:phase-two`。
6. 正式发布只导出项目白名单，不把 82 套完整 Arco CSS 默认塞入业务包。

Clip 的具体边界见 [CLIP-COMPATIBILITY.md](CLIP-COMPATIBILITY.md)。

## 7. 维护者视觉验收

日常修改先执行源码、类型和产物检查。发布前执行完整浏览器门禁：

```powershell
# 生成主题，并在三个视口切换全部 82 套主题。
npm run check:visual

# 构建、发布导出、哈希校验和浏览器门禁的完整聚合命令。
npm run check:phase-three
```

需要形成可归档截图时再执行：

```powershell
npm run capture:visual-baselines
```

该命令生成桌面、平板和手机共 246 张全页 PNG，并在 `artifacts/theme-baselines/manifest.json` 记录文件路径和 SHA-256。`artifacts/` 默认不提交 Git；发布流水线应将它作为独立构建产物保存。浏览器检查默认使用本机 Chrome。
