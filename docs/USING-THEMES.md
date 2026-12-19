# Vue 主题接入指南

适用于 Vue 3.5 及以上的 Vue 3 项目。Node.js 支持 20.x（从 20.19 起）或 22.12 及以上版本。只需安装项目实际使用的组件库。

## 选择一个包

| 项目使用的组件库 | 安装命令 | 接入要点 |
| --- | --- | --- |
| Arco Design Vue | `npm install @jishuya-ui/theme-arco` | 保留已有组件注册，直接切换主题 |
| Naive UI | `npm install @jishuya-ui/theme-naive` | [绑定 NConfigProvider](#naive-ui) |
| VXETable / VXE PC UI | `npm install @jishuya-ui/theme-vxe` | 保留原有基础样式，主题只调整颜色 |
| 混用多个库或只用自有组件 | `npm install @jishuya-ui/theme-kit` | [选择需要的样式](#组合使用) |

四个包都有 872 套主题。单库版只包含所选组件库的主题和可选的自有组件样式。更换包时先卸载旧包，再同时修改 `/config` 和 `/runtime` 前的包名。

## 选择主题并同步

以下以 Arco 为例。在项目根目录创建 `theme-kit.config.ts`。

```ts
import { defineThemeKitConfig } from '@jishuya-ui/theme-arco/config';

export default defineThemeKitConfig({ themes: ['light', 'dark'] });
```

按需要替换上面花括号里的内容。

| 想提供的选项 | 配置 |
| --- | --- |
| 固定一套主题 | `themes: ['light']` |
| 指定几套主题 | `themes: ['light', 'dark', 'inspired-linear']` |
| 全部深色主题 | `categories: ['dark']` |
| 精选主题，再加一套浅色 | `categories: ['featured'], include: ['light']` |
| 全部 872 套主题 | `themes: 'all'` |

`'all'` 单独使用。按分类或 ID 选择时，重复的主题只会保留一份。

启动开发服务或构建应用前，在项目根目录执行以下命令。升级主题包或修改配置后，请重新执行。

```sh
npx jishuya-theme-kit sync
```

如果同步后新增的主题文件仍返回 404，请重启开发服务并刷新页面。

## 切换主题

如果希望用户自己选择并记住上次的偏好，直接使用 [Vue 主题选择器](../templates/theme-consumer/README.md)。只需要固定主题或已有切换按钮时，可以在 `src/theme-runtime.ts` 中创建一个供整个应用共用的实例。

```ts
import { ThemeRuntime } from '@jishuya-ui/theme-arco/runtime';

export const themeRuntime = new ThemeRuntime({ assetBaseUrl: '/generated-themes' });
```

在 `src/App.vue` 中应用初始主题，按钮使用已同步的主题 ID。下面的示例需要 `light` 和 `dark` 两套主题。

```vue
<script setup lang="ts">
import { onMounted } from 'vue';
import { themeRuntime } from './theme-runtime';

onMounted(() => themeRuntime.apply('light'));
</script>

<template>
  <button type="button" @click="themeRuntime.apply('light')">浅色</button>
  <button type="button" @click="themeRuntime.apply('dark')">深色</button>
</template>
```

## Naive UI

仅在项目使用 Naive UI 时执行这一步。用下方代码替换 `src/theme-runtime.ts` 中的导入和实例定义。使用[选择器模板](../templates/theme-consumer/README.md)时，保留原有的 `ThemeOption` 类型和两个导出函数。混用多个库时，把导入路径改为 `@jishuya-ui/theme-kit/runtime`。

```ts
import { computed, shallowRef } from 'vue';
import { darkTheme, type GlobalThemeOverrides } from 'naive-ui';
import { ThemeRuntime } from '@jishuya-ui/theme-naive/runtime';

const ASSET_BASE_URL = '/generated-themes';
const isDark = shallowRef(false);
export const naiveTheme = computed(() => (isDark.value ? darkTheme : null));
export const naiveOverrides = shallowRef<GlobalThemeOverrides>({});

export const themeRuntime = new ThemeRuntime({
  assetBaseUrl: ASSET_BASE_URL,
  storageKey: 'project-theme-preference',
  onNaiveThemeChange(overrides, appearance) {
    isDark.value = appearance === 'dark';
    naiveOverrides.value = overrides as GlobalThemeOverrides;
  },
});
```

将下面的导入和模板合并到 `src/App.vue`，把需要切换主题的内容放在 `NConfigProvider` 内。已有该组件时，直接绑定两个属性即可。

```vue
<script setup lang="ts">
import { NConfigProvider } from 'naive-ui';
import { naiveTheme, naiveOverrides } from './theme-runtime';
</script>

<template>
  <NConfigProvider :theme="naiveTheme" :theme-overrides="naiveOverrides">
    <!-- 在这里放入主题选择器和页面内容 -->
  </NConfigProvider>
</template>
```

## 组合使用

完整版默认同步所有组件库及自有组件的样式。可以在 `theme-kit.config.ts` 中用 `adapters` 缩小范围，多个库共用同一个 `themeRuntime`。

| 项目需求 | 在配置中加入 |
| --- | --- |
| Arco 和 VXE | `adapters: ['arco', 'vxe']` |
| Arco 和自有组件，也适用于 Arco 单库版 | `adapters: ['arco', 'semantic']` |
| 仅自有组件 | `adapters: ['semantic']` |

启用 `semantic` 后，自有组件可以用 CSS 变量跟随主题变化。

```css
.panel {
  color: var(--theme-text-primary);
  background: var(--theme-bg-panel);
  border: 1px solid var(--theme-border);
}
```

## 预览和部署

- **预览主题**　想先对比效果，可在本仓库根目录运行 `npm ci` 和 `npm run dev`，打开终端显示的地址。在 Theme Studio 中搜索主题、并排对比两套风格，或切换桌面、平板和手机视图。地址栏中 `theme` 的值就是当前主题 ID。
- **部署项目**　将 `public/generated-themes/` 随应用一起发布。即使同步全部主题，浏览器也只加载选中的主题。升级时请一起更新应用和静态资源。
- **部署到子路径**　如果应用位于 `/admin/`，将配置的 `publicBaseUrl` 和运行时的 `assetBaseUrl` 都设为 `/admin/generated-themes`。使用选择器模板时，修改 `ASSET_BASE_URL` 即可更新运行时和目录地址。

Inspired 和 Stringers 系列借鉴公开的视觉风格，均为非官方主题。
