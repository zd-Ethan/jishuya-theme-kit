# npm 包按需主题接入

## 1. 推荐分发方式

`@jishuya-ui/theme-kit` npm 包携带运行时、类型、轻量目录和全部 82 套预构建主题。业务项目安装同一个包，但通过配置只把实际启用主题同步到自己的静态目录；浏览器切换时仍只加载当前主题。

安装包：

```powershell
npm install @jishuya-ui/theme-kit
```

在业务项目根目录创建 `theme-kit.config.ts`：

```ts
import { defineThemeKitConfig } from '@jishuya-ui/theme-kit/config';

export default defineThemeKitConfig({
  themes: ['light', 'dark', 'inspired-linear'],
  outputDir: 'public/generated-themes',
  publicBaseUrl: '/generated-themes',
});
```

执行同步：

```powershell
npx jishuya-theme-kit sync
```

`themes` 也可以设置为 `'all'`。同步命令会验证包内 manifest 和 SHA-256，删除上次由 Theme Kit 管理但本次不再启用的主题，再生成所选目录和 `catalog.json`：

```text
/generated-themes/catalog.json
/generated-themes/light/manifest.json
/generated-themes/light/arco.[hash].css
/generated-themes/light/semantic.[hash].css
/generated-themes/light/naive-overrides.[hash].json
/generated-themes/light/vxe-colors.[hash].css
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

在使用 Naive UI 的 Vue 根组件保留响应式 overrides 和明暗主题：

```ts
import { darkTheme, type GlobalThemeOverrides } from 'naive-ui';
import { computed, ref } from 'vue';

import { ThemeRuntime } from '@jishuya-ui/theme-kit/runtime';

const appearance = ref<'light' | 'dark'>('light');
const naiveOverrides = ref<GlobalThemeOverrides>({});
const naiveTheme = computed(() => (appearance.value === 'dark' ? darkTheme : null));

const themeRuntime = new ThemeRuntime({
  assetBaseUrl: '/generated-themes',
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
  console.warn('新主题资源加载失败，已保留上一个生效主题。', error);
}
```

`apply()` 加载失败时不会提交半套资源，也不需要调用 `reset()`。如果产品策略要求明确退出 Theme Kit 并切回旧实现，再调用 `reset()`，由宿主清空 Naive overrides，然后让旧实现恢复自身的 CSS 变量、Arco 明暗属性、VXE 明暗和桌面窗口主题。

灰度期至少验证：启动恢复、URL 与本地存储优先级、浅深切换、连续快速切换、资源 404、Naive Provider、Arco 弹层和 VXE 表格状态。

## 4. 固定单主题

完全不需要切换时，将配置中的 `themes` 设为单元素数组，并在应用启动时固定调用一次运行时。这样仍保留 manifest、哈希校验边界和 Naive Provider 回调：

```ts
await themeRuntime.apply('light');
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
6. 正式发布前执行 `theme:sync`，只让配置白名单进入业务项目构建目录。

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
