# Jishuya Theme Kit

[![npm version](https://img.shields.io/npm/v/@jishuya-ui/theme-kit.svg)](https://www.npmjs.com/package/@jishuya-ui/theme-kit)
[![npm downloads](https://img.shields.io/npm/dm/@jishuya-ui/theme-kit.svg)](https://www.npmjs.com/package/@jishuya-ui/theme-kit)

面向 Vue 3 项目的可复用主题包与 Theme Studio。它用同一份主题定义，为 **Arco Design Vue、Naive UI、VXETable / VXE PC UI 和项目自有组件**生成一致的主题资源，并提供运行时切换、按需同步、失败回退和资源完整性校验。

当前公开版本为 [`@jishuya-ui/theme-kit@0.1.0`](https://www.npmjs.com/package/@jishuya-ui/theme-kit)，包含 **82 套主题**：8 套 Clip 主题与 74 套 Inspired 主题。

## 这是什么

同时使用 Arco、Naive UI 和 VXETable 时，三个组件库的主题变量、暗色机制和组件前缀都不同。业务项目如果分别维护三套变量，很容易出现按钮、弹窗、表格和自有组件视觉不一致的问题。

Jishuya Theme Kit 将这些差异收敛到一套主题 Recipe：

- Arco Design Vue 使用编译后的完整主题 CSS，覆盖颜色、字体、密度、边框、圆角、阴影和关键组件变量。
- Naive UI 使用 `GlobalThemeOverrides`，由宿主项目的 `NConfigProvider` 接收。
- VXETable / VXE PC UI 只覆盖颜色变量，不改变表格尺寸、间距、圆角、边框宽度或阴影。
- 项目自有组件使用稳定的 `--theme-*` 语义 CSS 变量，不依赖组件库私有变量。
- npm 包携带全部主题，但业务项目可以只同步需要的主题，浏览器也只加载当前生效的一套。

主题切换不是简单替换主色。每套主题还可以表达排版、控件密度、形状、边界、层级阴影和少量组件特征，因此不同主题能够呈现中性、柔和、企业、终端、沉浸、精密或复古等不同视觉语言。

## 适配范围

| 消费方 | 适配方式 | 主题范围 |
|---|---|---|
| Arco Design Vue | Less 变量编译为完整 CSS | 颜色、字体、字号、密度、边框、圆角、阴影和关键组件变量 |
| Naive UI | `GlobalThemeOverrides` | 与 Arco 对齐的颜色、排版、形状、密度和组件变量 |
| VXETable / VXE PC UI | CSS 颜色变量 | 只适配颜色，不改变尺寸、间距、圆角、边框宽度或阴影 |
| 项目自有组件 | `--theme-*` 语义 CSS 变量 | 页面背景、表面、文字、边框、状态、圆角、密度和阴影 |

## 五分钟接入

### 1. 环境要求

- Node.js `^20.19.0` 或 `>=22.12.0`
- Vue `>=3.5.0 <4`
- 业务项目使用 `public` 或其他可公开访问的静态资源目录
- Arco、Naive UI、VXETable 和 VXE PC UI 由业务项目按实际需要安装

组件库都是可选 peer dependency。项目没有使用 Naive UI 或 VXETable 时，不需要为了 Theme Kit 额外安装它们。

### 2. 安装 npm 包

```bash
npm install @jishuya-ui/theme-kit
```

安装包包含运行时、类型、同步 CLI 和全部 82 套预构建主题。安装全部主题不等于浏览器会加载全部主题：下一步可以通过白名单只同步项目实际启用的主题。

### 3. 选择需要的主题

在业务项目根目录创建 `theme-kit.config.ts`：

```ts
import { defineThemeKitConfig } from '@jishuya-ui/theme-kit/config';

export default defineThemeKitConfig({
  themes: ['light', 'dark', 'inspired-linear'],
  outputDir: 'public/generated-themes',
  publicBaseUrl: '/generated-themes',
});
```

配置项说明：

| 配置项 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `themes` | `'all' \| readonly string[]` | 必填 | 同步全部主题，或明确列出需要的主题 ID |
| `outputDir` | `string` | `public/generated-themes` | 主题资源写入目录，必须位于当前项目内部 |
| `publicBaseUrl` | `string` | 从 `public` 下的输出目录推导 | 浏览器访问主题资源的 URL；输出目录不在 `public` 下时必须显式配置 |

需要同步全部主题时：

```ts
export default defineThemeKitConfig({
  themes: 'all',
});
```

### 4. 同步静态资源

```bash
npx jishuya-theme-kit sync
```

同步器会执行以下操作：

1. 校验配置和主题 ID。
2. 校验包内 manifest、资源路径和每个文件的 SHA-256。
3. 只复制 `themes` 中启用的主题。
4. 删除上次由 Theme Kit 管理、但本次已取消启用的主题目录。
5. 生成业务项目自己的 `catalog.json`。

推荐在业务项目的 `package.json` 中增加显式脚本：

```json
{
  "scripts": {
    "theme:check": "jishuya-theme-kit sync --dry-run",
    "theme:sync": "jishuya-theme-kit sync",
    "predev": "npm run theme:sync",
    "prebuild": "npm run theme:sync"
  }
}
```

如果项目已经存在 `predev` 或 `prebuild`，请把 `theme:sync` 合并到原脚本，不要重复声明同名字段。Theme Kit 不使用 `postinstall` 自动修改业务项目，资源同步始终是可审查的显式步骤。

同步后的目录示例：

```text
public/generated-themes/
├─ catalog.json
├─ light/
│  ├─ manifest.json
│  ├─ arco.[hash].css
│  ├─ semantic.[hash].css
│  ├─ naive-overrides.[hash].json
│  └─ vxe-colors.[hash].css
├─ dark/
└─ inspired-linear/
```

不要手动改写 manifest 或内容哈希文件名。运行时会先读取 manifest，再定位该版本的真实资源文件。

### 5. 创建主题运行时

例如创建 `src/theme/theme-runtime.ts`：

```ts
import { darkTheme, type GlobalThemeOverrides } from 'naive-ui';
import { computed, ref } from 'vue';

import { ThemeRuntime } from '@jishuya-ui/theme-kit/runtime';

export const themeAppearance = ref<'light' | 'dark'>('light');
export const naiveThemeOverrides = ref<GlobalThemeOverrides>({});
export const naiveTheme = computed(() =>
  themeAppearance.value === 'dark' ? darkTheme : null,
);

export const themeRuntime = new ThemeRuntime({
  assetBaseUrl: '/generated-themes',
  storageKey: 'my-project-theme',
  onNaiveThemeChange(overrides, appearance) {
    naiveThemeOverrides.value = overrides as GlobalThemeOverrides;
    themeAppearance.value = appearance;
  },
});

/** 切换并持久化业务项目主题。 */
export async function applyProjectTheme(themeId: string): Promise<void> {
  await themeRuntime.apply(themeId);
}

/** 恢复已保存主题，没有记录时使用默认浅色主题。 */
export async function restoreProjectTheme(): Promise<void> {
  await applyProjectTheme(themeRuntime.readStoredThemeId() ?? 'light');
}
```

应用启动时调用：

```ts
await restoreProjectTheme();
```

用户在设置页选择主题时，只需要传入主题 ID：

```ts
await applyProjectTheme('inspired-linear');
```

没有使用 Naive UI 的项目可以删除 Naive 相关状态和 `onNaiveThemeChange`，保留最小运行时：

```ts
import { ThemeRuntime } from '@jishuya-ui/theme-kit/runtime';

const themeRuntime = new ThemeRuntime({
  assetBaseUrl: '/generated-themes',
  storageKey: 'my-project-theme',
});

await themeRuntime.apply('light');
```

### 6. 绑定 Naive UI Provider

在 Vue 根组件中绑定运行时提供的明暗主题和 overrides：

```vue
<script setup lang="ts">
import { NConfigProvider } from 'naive-ui';

import {
  naiveTheme,
  naiveThemeOverrides,
} from './theme/theme-runtime';
</script>

<template>
  <NConfigProvider
    :theme="naiveTheme"
    :theme-overrides="naiveThemeOverrides"
  >
    <RouterView />
  </NConfigProvider>
</template>
```

Arco 不需要额外 Provider：运行时会加载编译后的 Arco CSS，并同步 `body[arco-theme]`。VXE 颜色 CSS 也会同时加载，并在根元素同步 `data-vxe-ui-theme="light | dark"`。

### 7. 让自有组件使用语义变量

不要在业务 CSS 中依赖 Arco、Naive 或 VXE 的私有变量。自有组件使用稳定的 `--theme-*` 变量：

```css
.work-panel {
  color: var(--theme-text-primary);
  background: var(--theme-bg-panel);
  border: var(--theme-border-width) solid var(--theme-border);
  border-radius: var(--theme-card-radius);
  box-shadow: var(--theme-shadow-low);
}

.primary-action {
  color: var(--theme-on-primary);
  background: var(--theme-primary);
}
```

常用语义变量包括背景、表面、文字、边框、主色、成功、警告、错误、焦点环、字体、圆角、控件高度和阴影。完整变量以每套主题的 `semantic.[hash].css` 为准。

## 主题如何切换

`ThemeRuntime.apply(themeId)` 会按以下顺序工作：

1. 获取目标主题的 `manifest.json`。
2. 并行预加载 Arco CSS、语义 CSS、VXE 颜色 CSS 和 Naive overrides。
3. 只有全部资源加载成功后，才一次性提交新主题。
4. 下一帧移除旧主题资源，避免切换过程出现半套样式。
5. 配置了 `storageKey` 时保存主题 ID。

加载失败时，运行时会移除未完成的新资源，并保留上一套已经生效的主题。不要在 `apply()` 失败后立即调用 `reset()`；`reset()` 只用于明确退出 Theme Kit、切回宿主项目旧主题实现的场景。

已有旧主题系统的项目，推荐先使用默认关闭的功能开关并行试用：

```ts
try {
  await themeRuntime.apply(themeId);
} catch (error) {
  console.warn('主题资源加载失败，已保留上一个生效主题。', error);
}
```

## CLI 命令

```text
jishuya-theme-kit sync [--config <path>] [--cwd <path>] [--dry-run]
jishuya-theme-kit --version
```

| 命令或参数 | 用途 |
|---|---|
| `sync` | 按配置同步项目启用的主题资源 |
| `-c, --config <path>` | 指定配置文件；默认搜索 `theme-kit.config.*` |
| `--cwd <path>` | 指定业务项目根目录 |
| `--dry-run` | 只校验配置和资源，不写入文件 |
| `-h, --help` | 显示帮助 |
| `-v, --version` | 显示版本 |

## 全部 82 套主题

当前目录包含 55 套浅色主题、27 套深色主题，覆盖 7 类主题母版：中性、柔和、企业、终端、沉浸、精密和复古。

> `Inspired` 表示从公开视觉语言中抽象颜色、排版、形状和密度意图，不代表对应品牌的官方主题或获得品牌授权。包内不包含第三方 Logo、插画、商标素材或无授权字体文件。

### Clip 主题（8 套）

这 8 套来自 Clip 项目现有主题，并已迁移到与其他主题相同的 Recipe、构建和运行时体系中。

| 主题 ID | 名称 | 模式 | 风格 | 代表色 | 简介 |
|---|---|---|---|---|---|
| `light` | 浅色 | 浅色 | 中性 | `#0aa78b` | 明亮、清晰的默认工作区，使用青绿色作为主要操作色。 |
| `slate-light` | 冷灰 | 浅色 | 精密 | `#3f6fd8` | 克制的蓝灰工具界面，层级更稳，适合高密度操作。 |
| `naive-light` | Naive | 浅色 | 中性 | `#18a058` | 对齐 Naive UI 默认浅色语义的中性工作区。 |
| `jade-light` | 玉石 | 浅色 | 柔和 | `#18a058` | 清爽的玉石绿工作区，强调自然但保持信息密度。 |
| `mint-light` | 薄荷 | 浅色 | 柔和 | `#4ba97f` | 柔和轻盈的浅绿主题，适合长时间浏览和素材整理。 |
| `dark` | 深色 | 深色 | 终端 | `#50e3c2` | 低照度下使用的沉浸式深色工作区，青色突出关键操作。 |
| `graphite` | 石墨 | 深色 | 精密 | `#7aa2ff` | 中性的专业深灰工作站，蓝色焦点适合精密编辑。 |
| `forest-dark` | 深林 | 深色 | 终端 | `#38c172` | 深色工作站基底搭配自然绿色高亮，层级区分更强。 |

### Inspired 精选主题（10 套）

| 主题 ID | 名称 | 模式 | 风格 | 代表色 | 简介 |
|---|---|---|---|---|---|
| `inspired-airbnb` | Airbnb | 浅色 | 柔和 | `#ff385c` | 暖白画布、友好的柔和圆角与高辨识度珊瑚红操作色。 |
| `inspired-linear` | Linear | 深色 | 精密 | `#5e6ad2` | 近黑精密界面、细灰边界与克制的薰衣草蓝焦点。 |
| `inspired-ibm` | IBM | 浅色 | 企业 | `#0f62fe` | Carbon 风格的平直企业界面，方正结构与强势 IBM 蓝。 |
| `inspired-bmw` | BMW | 浅色 | 企业 | `#1c69d4` | 高对比汽车企业界面，轻字重正文、硬朗控件和品牌蓝。 |
| `inspired-spotify` | Spotify | 深色 | 沉浸 | `#1ed760` | 内容优先的沉浸式深色界面，胶囊操作与鲜明绿色状态。 |
| `inspired-dell-1996` | Dell 1996 | 浅色 | 复古 | `#e91d2a` | 目录时代的高密度企业界面，硬边框、衬线正文与鲜明色块。 |
| `inspired-stripe` | Stripe | 浅色 | 精密 | `#533afd` | 金融基础设施风格的精细浅色界面，冷白层级与电光靛蓝。 |
| `inspired-warp` | Warp | 深色 | 终端 | `#f7f5f0` | 暖黑终端界面，米白反相操作、极紧圆角和克制层级。 |
| `inspired-nintendo-2001` | Nintendo 2001 | 浅色 | 复古 | `#e60012` | Y2K 控制台式界面，紫蓝机身、硬边面板与红橙信号色。 |
| `inspired-apple` | Apple | 浅色 | 柔和 | `#0066cc` | 内容优先的极简浅色界面，轻边界、单一操作蓝与胶囊控件。 |

### Inspired 扩展主题（64 套）

| 主题 ID | 名称 | 模式 | 风格 | 代表色 | 简介 |
|---|---|---|---|---|---|
| `inspired-airtable` | Airtable | 浅色 | 精密 | `#181d26` | Airtable 风格的浅色精密界面，适合表格、看板和高密度数据工作区。 |
| `inspired-binance` | Binance | 深色 | 终端 | `#fcd535` | 黑黄高对比的深色终端界面，适合行情、监控和实时数据场景。 |
| `inspired-bmw-m` | BMW M | 深色 | 企业 | `#0066b1` | 深色汽车企业界面，使用冷蓝强调操作与性能信息。 |
| `inspired-bugatti` | Bugatti | 深色 | 企业 | `#ffffff` | 黑白高对比的深色企业主题，强调克制、精密和高端质感。 |
| `inspired-cal` | Cal | 浅色 | 精密 | `#111111` | 极简黑白日程工具风格，边界清楚、信息密度紧凑。 |
| `inspired-claude` | Claude | 浅色 | 柔和 | `#cc785c` | 暖白与陶土色构成的柔和内容界面，适合阅读和对话场景。 |
| `inspired-clay` | Clay | 浅色 | 柔和 | `#0a0a0a` | 温暖浅色画布搭配黑色操作，适合内容与关系管理界面。 |
| `inspired-clickhouse` | ClickHouse | 深色 | 终端 | `#faff69` | 近黑背景与荧光黄强调色，适合数据库和分析控制台。 |
| `inspired-cohere` | Cohere | 浅色 | 柔和 | `#003c33` | 清洁浅色表面搭配深绿操作色，适合 AI 与知识工作区。 |
| `inspired-coinbase` | Coinbase | 浅色 | 中性 | `#0052ff` | 明亮中性画布与高辨识度蓝色操作，适合金融数据界面。 |
| `inspired-composio` | Composio | 深色 | 终端 | `#1a26ff` | 深色终端式工作区，以高饱和蓝突出连接和自动化操作。 |
| `inspired-cursor` | Cursor | 浅色 | 精密 | `#f54e00` | 温和浅色工具界面，以橙色焦点突出编辑和快捷操作。 |
| `inspired-elevenlabs` | ElevenLabs | 浅色 | 精密 | `#292524` | 灰白画布与深色操作构成的精密音频工具风格。 |
| `inspired-expo` | Expo | 浅色 | 精密 | `#000000` | 黑白极简的开发者工具界面，强调清晰边界和内容层级。 |
| `inspired-ferrari` | Ferrari | 深色 | 企业 | `#da291c` | 深灰基底与赛车红强调色，适合高对比品牌化控制台。 |
| `inspired-figma` | Figma | 浅色 | 精密 | `#000000` | 面向设计工具的浅色精密界面，控制层级紧凑且清晰。 |
| `inspired-framer` | Framer | 深色 | 沉浸 | `#0099ff` | 近黑画布与亮蓝操作色，适合视觉编辑和沉浸式创作。 |
| `inspired-hashicorp` | HashiCorp | 深色 | 企业 | `#2b89ff` | 黑色企业控制台搭配蓝色焦点，适合基础设施管理界面。 |
| `inspired-hp` | HP | 浅色 | 企业 | `#024ad8` | 清洁白色企业工作区，以品牌蓝组织操作和信息层级。 |
| `inspired-intercom` | Intercom | 浅色 | 柔和 | `#111111` | 暖灰内容画布与黑色操作，适合客服、消息和客户管理。 |
| `inspired-kraken` | Kraken | 浅色 | 柔和 | `#7132f5` | 白色表面与紫色操作构成的柔和金融工作区。 |
| `inspired-lamborghini` | Lamborghini | 深色 | 企业 | `#ffc000` | 黑色企业界面搭配明黄强调，强调性能感和强对比。 |
| `inspired-lovable` | Lovable | 深色 | 柔和 | `#fcfbf8` | 深色柔和画布与浅色操作，适合生成式创作和对话界面。 |
| `inspired-mastercard` | Mastercard | 浅色 | 柔和 | `#eb001b` | 明亮柔和的金融界面，以红色突出支付和关键操作。 |
| `inspired-meta` | Meta | 浅色 | 中性 | `#0064e0` | 通用浅色社交产品风格，以蓝色建立清晰操作层级。 |
| `inspired-minimax` | MiniMax | 浅色 | 沉浸 | `#ff5530` | 轻量浅色沉浸界面，以橙红色突出 AI 生成和内容操作。 |
| `inspired-mintlify` | Mintlify | 浅色 | 精密 | `#00b48a` | 文档工具式浅色界面，以薄荷绿强调导航和代码信息。 |
| `inspired-miro` | Miro | 浅色 | 柔和 | `#4262ff` | 明亮协作画布与蓝色操作，适合白板和团队协作场景。 |
| `inspired-mistral-ai` | Mistral | 浅色 | 复古 | `#fa520f` | 浅色复古技术界面，以橙色信号突出模型和开发操作。 |
| `inspired-mongodb` | MongoDB | 浅色 | 企业 | `#00b545` | 清洁企业数据界面，以绿色表达数据库状态和主要操作。 |
| `inspired-nike` | Nike | 浅色 | 沉浸 | `#111111` | 大面积留白与黑色高对比操作，适合内容和商品展示。 |
| `inspired-notion` | Notion | 浅色 | 柔和 | `#5645d4` | 温和文档工作区，以克制紫色补充导航和交互焦点。 |
| `inspired-nvidia` | NVIDIA | 浅色 | 企业 | `#76b900` | 浅色企业控制台搭配 NVIDIA 绿，适合算力和设备管理。 |
| `inspired-ollama` | Ollama | 浅色 | 中性 | `#000000` | 简洁黑白的本地模型工具风格，减少装饰并突出内容。 |
| `inspired-opencode-ai` | OpenCode | 浅色 | 终端 | `#201d1d` | 浅色终端式界面，以深色文本和紧凑边界突出代码操作。 |
| `inspired-pinterest` | Pinterest | 浅色 | 柔和 | `#e60023` | 明亮内容画布与红色操作，适合图片、素材和收藏场景。 |
| `inspired-playstation` | PlayStation | 深色 | 沉浸 | `#0070d1` | 黑色沉浸界面与 PlayStation 蓝，适合媒体和内容浏览。 |
| `inspired-posthog` | PostHog | 浅色 | 复古 | `#f7a501` | 灰绿色复古工作区搭配琥珀色操作，适合分析和事件数据。 |
| `inspired-raycast` | Raycast | 深色 | 沉浸 | `#ffffff` | 近黑命令面板与高对比文字，适合快捷操作和搜索界面。 |
| `inspired-renault` | Renault | 浅色 | 企业 | `#ffed00` | 清洁企业画布与亮黄色信号色，强调品牌和关键操作。 |
| `inspired-replicate` | Replicate | 浅色 | 精密 | `#ea2804` | 米白精密工具界面，以橙红色突出运行和生成操作。 |
| `inspired-resend` | Resend | 深色 | 精密 | `#fcfdff` | 极简黑白邮件基础设施界面，边界克制、信息密度清晰。 |
| `inspired-revolut` | Revolut | 深色 | 柔和 | `#494fdf` | 黑色金融工作区与靛蓝操作色，兼顾沉浸感和柔和层级。 |
| `inspired-runwayml` | Runway | 深色 | 沉浸 | `#fefefe` | 近黑创作画布与高对比操作，适合视频和生成式内容工具。 |
| `inspired-sanity` | Sanity | 深色 | 精密 | `#f36458` | 深灰内容工具界面，以珊瑚红突出编辑和发布操作。 |
| `inspired-sentry` | Sentry | 浅色 | 柔和 | `#6a5fc1` | 明亮监控工作区与紫色焦点，适合错误和性能信息展示。 |
| `inspired-shopify` | Shopify | 深色 | 沉浸 | `#99b3ad` | 黑色商业工作区搭配低饱和绿灰，适合商品和运营界面。 |
| `inspired-slack` | Slack | 浅色 | 柔和 | `#4a154b` | 明亮协作界面与深紫操作色，适合消息和团队工作区。 |
| `inspired-spacex` | SpaceX | 深色 | 企业 | `#ffffff` | 极简黑白企业界面，适合监控、任务和高对比信息展示。 |
| `inspired-starbucks` | Starbucks | 浅色 | 柔和 | `#00754a` | 暖白内容画布与深绿操作，呈现自然、友好的服务界面。 |
| `inspired-supabase` | Supabase | 浅色 | 精密 | `#24b47e` | 清洁开发者控制台与绿色状态，适合数据库和后端工具。 |
| `inspired-superhuman` | Superhuman | 浅色 | 柔和 | `#1b1938` | 明亮高效的邮件工作区，以深靛色组织快捷操作和层级。 |
| `inspired-tesla` | Tesla | 浅色 | 企业 | `#3e6ae1` | 极简浅色企业界面，以蓝色强调设备和控制操作。 |
| `inspired-theverge` | The Verge | 深色 | 复古 | `#3cffd0` | 深色媒体界面与荧光青色信号，强调内容和复古科技感。 |
| `inspired-together-ai` | Together AI | 浅色 | 精密 | `#000000` | 黑白精密的 AI 开发界面，突出模型、代码和运行信息。 |
| `inspired-uber` | Uber | 浅色 | 企业 | `#000000` | 高对比黑白企业界面，结构直接、操作层级明确。 |
| `inspired-vercel` | Vercel | 浅色 | 精密 | `#171717` | 极简黑白开发平台风格，适合部署、日志和项目管理。 |
| `inspired-vodafone` | Vodafone | 浅色 | 企业 | `#e60000` | 明亮企业工作区与红色操作，适合服务和运营管理。 |
| `inspired-voltagent` | VoltAgent | 深色 | 终端 | `#00d992` | 深色代理开发控制台与亮绿色状态，适合流程和日志界面。 |
| `inspired-webflow` | Webflow | 浅色 | 精密 | `#146ef5` | 白色视觉编辑工具与鲜明蓝色操作，适合设计和发布流程。 |
| `inspired-wired` | WIRED | 浅色 | 复古 | `#000000` | 黑白高对比的编辑式复古界面，强调标题、分区和内容密度。 |
| `inspired-wise` | Wise | 浅色 | 柔和 | `#9fe870` | 浅色金融界面与明亮青柠绿，呈现轻量、友好的操作感。 |
| `inspired-x-ai` | xAI | 深色 | 精密 | `#ffffff` | 深色黑白精密界面，适合对话、模型状态和技术信息展示。 |
| `inspired-zapier` | Zapier | 浅色 | 复古 | `#ff4f00` | 暖白自动化工作区与高辨识度橙色，适合流程和连接管理。 |

业务项目配置中的 `themes` 必须使用表格第一列的主题 ID，而不是显示名称。

## npm 包入口

```text
@jishuya-ui/theme-kit
@jishuya-ui/theme-kit/arco
@jishuya-ui/theme-kit/naive
@jishuya-ui/theme-kit/vxe
@jishuya-ui/theme-kit/runtime
@jishuya-ui/theme-kit/config
```

| 入口 | 用途 |
|---|---|
| 包根入口 | 主题 Recipe、目录查询、类型和颜色工具 |
| `/arco` | Arco Less 变量适配器 |
| `/naive` | Naive `GlobalThemeOverrides` 适配器 |
| `/vxe` | VXE 颜色变量适配器 |
| `/runtime` | 浏览器端 `ThemeRuntime` |
| `/config` | `theme-kit.config.*` 类型与 `defineThemeKitConfig` |

普通业务项目通常只需要 `/runtime` 和 `/config`。其余入口主要用于主题开发、审计或二次构建。

## 主题资源组成

每套主题包含以下资源：

| 文件 | 用途 |
|---|---|
| `manifest.json` | 主题 ID、明暗、来源、版本、资源文件名和 SHA-256 |
| `arco.[hash].css` | Arco Design Vue 完整主题 CSS |
| `arco-vars.[hash].less` | 最终 Arco Less 变量，供审计或二次编译 |
| `naive-overrides.[hash].json` | `ThemeRuntime` 加载的 Naive overrides |
| `naive-overrides.[hash].mjs` | 可直接导入的 Naive overrides 模块 |
| `naive-token-report.[hash].json` | Naive 变量覆盖审计报告 |
| `vxe-colors.[hash].css` | VXETable 与 VXE PC UI 颜色变量 |
| `semantic.[hash].css` | 项目自有组件使用的语义变量 |

当前 npm 包约 4.60MB，解压后约 41.14MB。体积主要来自 82 套预编译 Arco CSS；业务项目同步和浏览器运行时都可以按主题白名单使用，不会一次加载全部 CSS。

## 支持版本

| 依赖 | 当前基线 |
|---|---|
| Vue | `>=3.5.0 <4` |
| Arco Design Vue | `2.58.x` |
| Naive UI | `2.44.x` |
| VXETable | `4.18.x` / `4.19.x` |
| VXE PC UI | `4.13.x` / `4.15.x` |

组件库升级后应重新提取官方变量目录、审查变量 diff 并运行完整主题校验，不能只修改依赖版本号。

## 常见问题

### 安装包包含 82 套主题，会不会全部进入浏览器？

不会。npm 包包含完整主题资源，`sync` 只复制配置白名单，`ThemeRuntime` 只加载当前主题。业务项目的 JavaScript 也不会把全部主题 CSS 打进同一个入口。

### 为什么切换后 Naive UI 没变化？

确认已经提供 `onNaiveThemeChange`，并把 `naiveTheme`、`naiveThemeOverrides` 绑定到应用根部的 `NConfigProvider`。

### 为什么 manifest 或 CSS 返回 404？

先执行 `npx jishuya-theme-kit sync`，再确认 `outputDir` 对应静态目录，且 `publicBaseUrl` 与 `ThemeRuntime.assetBaseUrl` 完全一致。部署在子路径时不要固定使用根路径 `/generated-themes`。

### SSR 项目如何使用？

`ThemeRuntime` 依赖 `document`、`fetch` 和 `localStorage`，应只在浏览器客户端创建并调用。服务端渲染阶段不要实例化运行时。

### 可以只使用一套固定主题吗？

可以。把 `themes` 设置为单元素数组，并在应用启动时固定调用一次 `apply()`。这样仍保留 manifest、哈希资源和 Naive Provider 的一致接入方式。

### 可以直接修改生成后的 CSS 吗？

不推荐。文件名和 manifest 包含内容哈希，手动修改会破坏完整性边界。主题设计应在 Recipe 或构建器中修改，然后重新生成和同步。

## Theme Studio 与仓库开发

如果只是使用 npm 包，不需要克隆本仓库。只有开发主题、检查组件覆盖或发布新版本时才需要运行 Theme Studio。

```bash
git clone https://github.com/zd-Ethan/jishuya-theme-kit.git
cd jishuya-theme-kit
npm install
npm run dev
```

Studio 使用隔离 iframe 预览真实生成产物，覆盖 Arco、Naive UI 和 VXETable 的操作、表单、选择、导航、反馈、浮层、加载、空态、表格状态和分页。

### 质量门禁

| 命令 | 用途 |
|---|---|
| `npm run check` | Lint、类型检查和 82 套主题源码校验 |
| `npm run build` | 完整检查、主题生成、主题包和 Studio 构建 |
| `npm run check:visual` | 82 套主题在桌面、平板、手机三个视口中的浏览器门禁 |
| `npm run capture:visual-baselines` | 生成 246 张全页截图和 SHA-256 清单 |
| `npm run validate:release` | 校验发布 manifest、路径和资源哈希 |
| `npm run prepare:theme-package` | 构建并暂存包含 82 套主题的 npm 包内容 |
| `npm run validate:theme-package` | 验证包元数据、配置 API 和按需同步 |
| `npm run check:phase-three` | 构建、发布导出、哈希校验和浏览器门禁的完整验收 |

## 构建流程

```mermaid
flowchart LR
  A["归一化源数据"] --> B["Theme Recipe"]
  C["官方变量目录"] --> D["主题构建器"]
  E["7 类主题母版"] --> B
  B --> D
  D --> F["Arco CSS"]
  D --> G["Naive overrides"]
  D --> H["VXE 颜色 CSS"]
  D --> I["语义 CSS"]
  F --> J["ThemeRuntime"]
  G --> J
  H --> J
  I --> J
```

主题源码只表达设计意图，构建器按照“官方变量基线 → 主题母版 → 单主题 Recipe”的顺序生成组件库实际消费的产物，避免维护 82 份互相复制的巨型变量文件。

## 仓库结构

```text
jishuya-theme-kit/
├─ apps/studio/                    # 中性外壳与 iframe 主题预览
├─ packages/theme-kit/             # Recipe、适配器、运行时、配置 API 和同步 CLI
├─ sources/                        # 可复现的归一化主题源数据
├─ generated/catalogs/             # 官方变量目录与版本信息
├─ public/generated-themes/        # 开发和 Studio 使用的主题资源
├─ templates/theme-consumer/       # 业务项目消费模板
├─ scripts/                        # 导入、生成、导出和校验脚本
├─ tests/visual/                   # Playwright 主题矩阵测试
└─ docs/                           # 架构、接入、兼容与阶段报告
```

## 项目边界

- Theme Kit 负责主题定义、三组件库适配、静态资源生成、同步和运行时切换。
- 业务项目负责主题选择 UI、功能开关、Naive Provider、错误提示和旧主题回退策略。
- Clip 已完成默认关闭、失败可回退的试点接入，旧主题实现仍然保留。
- XianYuAssistant 和其他业务项目尚未接入，本仓库不会自动修改任何业务项目。

## 进一步阅读

- [npm 包按需主题接入](docs/USING-THEMES.md)
- [架构与产物边界](docs/ARCHITECTURE.md)
- [Clip 兼容与试点接入](docs/CLIP-COMPATIBILITY.md)
- [三阶段路线图](docs/ROADMAP.md)
- [第一阶段报告](docs/PHASE-ONE-REPORT.md)
- [第二阶段报告](docs/PHASE-TWO-REPORT.md)
- [第三阶段报告](docs/PHASE-THREE-REPORT.md)
