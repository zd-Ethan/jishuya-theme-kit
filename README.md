# Jishuya Theme Kit

[![npm 版本](https://img.shields.io/npm/v/@jishuya-ui/theme-kit.svg)](https://www.npmjs.com/package/@jishuya-ui/theme-kit)

为 Vue 3 项目提供 **872 套主题**，包含 452 套浅色和 420 套深色。你可以固定一种风格，也可以让用户自己选。即使开放全部主题，浏览器也只按需加载当前选择的样式。

[按组件库接入](docs/USING-THEMES.md) · [复制 Vue 主题选择器](templates/theme-consumer/README.md)

## 选一个包

根据项目使用的组件库，选择一条命令执行。每个包都包含全部主题，单库版不带另外两个组件库的主题文件。

| 项目使用的组件库 | 安装命令 |
| --- | --- |
| Arco Design Vue | `npm install @jishuya-ui/theme-arco` |
| Naive UI | `npm install @jishuya-ui/theme-naive` |
| VXETable / VXE PC UI | `npm install @jishuya-ui/theme-vxe` |
| 多个组件库，或只用自有组件 | `npm install @jishuya-ui/theme-kit` |

## 试试明暗切换

下面以 Arco 为例。在项目根目录创建 `theme-kit.config.ts`，先选两套主题。

```ts
import { defineThemeKitConfig } from '@jishuya-ui/theme-arco/config';

export default defineThemeKitConfig({ themes: ['light', 'dark'] });
```

在同一目录运行同步命令。

```sh
npx jishuya-theme-kit sync
```

在 `src/theme-runtime.ts` 中创建一个全局共用的主题实例。

```ts
import { ThemeRuntime } from '@jishuya-ui/theme-arco/runtime';

export const themeRuntime = new ThemeRuntime({ assetBaseUrl: '/generated-themes' });
```

在 `src/App.vue` 中默认使用浅色，并提供两个切换按钮。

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

使用其他包时，同时替换 `/config` 和 `/runtime` 前的包名。Naive UI 还需[绑定 NConfigProvider](docs/USING-THEMES.md#naive-ui)，VXE 保留原有基础样式。

想让用户从全部主题中挑选？把配置改为 `themes: 'all'`，重新同步，再用 [Vue 主题选择器](templates/theme-consumer/README.md) 展示选项并记住上次选择。
