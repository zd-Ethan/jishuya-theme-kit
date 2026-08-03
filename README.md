# Jishuya Theme Kit

面向 Vue 3 项目的可复用主题编译器与 Theme Studio。一份 `ThemeRecipe` 可以生成 Arco Design Vue、Naive UI、VXETable 和项目自有组件共同使用的主题产物。

当前仓库包含 **82 套主题**：74 套 Inspired 主题与 Clip 现有 8 套主题。仓库内三阶段建设已经完成，主题均可生成、预览、按需导出和自动验收。

## 适配范围

| 消费方 | 适配方式 | 范围 |
|---|---|---|
| Arco Design Vue | Less 变量编译 | 颜色、字体、字号、密度、边框、圆角、阴影和关键组件变量 |
| Naive UI | `GlobalThemeOverrides` | 与 Arco 保持一致的完整设计维度，并输出变量审计报告 |
| VXETable / VXE PC UI | CSS 颜色变量 | **只适配颜色**，不改变尺寸、间距、圆角、边框宽度或阴影 |
| 项目自有组件 | 语义 CSS 变量 | 使用稳定的 `--theme-*` 变量，不直接依赖组件库内部变量 |

项目不把 82 套主题维护成互相复制的巨型变量文件。主题源码只表达设计意图，构建器按照“官方变量基线 → 主题母版 → 单主题 Recipe”的顺序生成各组件库真正消费的产物。

## 核心能力

- npm 包携带 82 套主题，业务项目可通过配置同步全部或指定白名单。
- Arco、Naive UI、VXETable 与项目语义变量来自同一份主题定义。
- Theme Studio 使用隔离 iframe，极端主题不会污染工作台外壳。
- 支持搜索、来源/明暗/母版筛选、单主题预览和双主题 A/B 对比。
- `ThemeRuntime` 先预加载全部资源，再原子提交主题；加载失败时保留旧主题。
- 发布资源使用内容哈希文件名和 manifest，可缓存、校验和独立回滚。
- 浏览器门禁覆盖 82 套主题与桌面、平板、手机三个视口，共 246 组组合。

## 快速开始

### 环境要求

- Node.js `^20.19.0` 或 `>=22.12.0`
- npm workspace
- Chrome，用于 Playwright 浏览器验收

### 安装并启动 Theme Studio

```powershell
git clone https://github.com/zd-Ethan/jishuya-theme-kit.git
cd jishuya-theme-kit
npm install
npm run dev
```

`npm run dev` 会先生成主题资源，再启动 Studio。请使用终端输出的本地地址访问工作台。

只需要重新启动 Studio、且本地已经存在生成资源时，可以执行：

```powershell
npm run dev:studio
```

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

每个开发主题目录位于 `public/generated-themes/{theme-id}/`，包含：

| 文件 | 用途 |
|---|---|
| `manifest.json` | 主题 ID、明暗、来源、版本和资源哈希 |
| `arco.css` | Arco Design Vue 完整主题 CSS |
| `arco-vars.less` | 最终 Arco Less 变量，供审计或二次编译 |
| `naive-overrides.json` | `ThemeRuntime` 加载的 Naive overrides |
| `naive-overrides.mjs` | 可直接导入的 Naive overrides 模块 |
| `naive-token-report.json` | Naive 变量覆盖审计报告 |
| `vxe-colors.css` | VXETable 与 VXE PC UI 颜色变量 |
| `semantic.css` | 项目自有组件使用的语义变量 |

### 业务项目按需同步

安装包包含全部 82 套主题，但业务项目构建目录只需要同步实际启用的主题：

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

然后显式同步资源：

```powershell
npx jishuya-theme-kit sync
```

同步命令会校验资源哈希，只复制配置中的主题，并生成对应的 `catalog.json`。`themes` 设置为 `'all'` 时同步全部主题。当前 npm 试包约 4.60MB，解压后约 41.14MB；这些是开发依赖和静态源资源，不会被一次性加载到浏览器。

## 项目接入

主题包提供以下入口：

```text
@jishuya-ui/theme-kit
@jishuya-ui/theme-kit/arco
@jishuya-ui/theme-kit/naive
@jishuya-ui/theme-kit/vxe
@jishuya-ui/theme-kit/runtime
@jishuya-ui/theme-kit/config
```

Vue 和三个组件库由宿主项目提供。Naive UI、VXETable 与 Arco 入口均为可选 peer dependency，项目只导入实际使用的适配器。

动态切换的最小运行时示例：

```ts
import { ThemeRuntime } from '@jishuya-ui/theme-kit/runtime';

const themeRuntime = new ThemeRuntime({
  assetBaseUrl: '/generated-themes',
  storageKey: 'my-project-theme',
  onNaiveThemeChange(overrides, appearance) {
    // 在宿主项目中同步 NConfigProvider overrides 和明暗主题。
  },
});

await themeRuntime.apply('inspired-linear');
```

推荐先保留业务项目原有主题实现，通过默认关闭的功能开关试用新运行时。`apply()` 加载失败时不要调用 `reset()`，运行时会保留上一个已生效主题；只有明确退出 Theme Kit、切回旧主题实现时才重置，并由宿主同步清空 Naive overrides。完整 Provider 示例、固定单主题方式和上线顺序见 [npm 包按需主题接入](docs/USING-THEMES.md)。

## Theme Studio 与质量门禁

Studio 预览真实生成产物，不维护另一套仅用于演示的主题映射。组件矩阵包含：

- Arco Design Vue：按钮状态、表单、选择、导航、反馈、浮层、弹窗、加载和空状态。
- Naive UI：对应的操作、输入、选择、状态、反馈、浮层和数据展示。
- VXETable：工具栏、输入、选择、表格状态、行状态和分页。

常用验收命令：

| 命令 | 用途 |
|---|---|
| `npm run check` | Lint、类型检查和 82 套主题源码校验 |
| `npm run build` | 完整检查、主题生成、主题包和 Studio 构建 |
| `npm run check:visual` | 82 套主题在三个视口中的浏览器门禁 |
| `npm run capture:visual-baselines` | 生成 246 张全页截图和 SHA-256 清单 |
| `npm run validate:release` | 校验发布 manifest、路径与资源哈希 |
| `npm run prepare:theme-package` | 构建并暂存包含 82 套主题的 npm 包内容 |
| `npm run validate:theme-package` | 验证包元数据、TypeScript 配置与按需同步 |
| `npm run check:phase-three` | 构建、发布导出、哈希校验和浏览器门禁的完整验收 |

截图基线生成到 `artifacts/theme-baselines/`，属于构建产物，默认不提交 Git。

## 支持版本

| 依赖 | 当前基线 |
|---|---|
| Vue | `>=3.5.0 <4` |
| Arco Design Vue | `2.58.x` |
| Naive UI | `2.44.x` |
| VXETable | `4.18.x` / `4.19.x` |
| VXE PC UI | `4.13.x` / `4.15.x` |

组件库升级时必须重新提取官方变量目录、审查变量 diff，并通过完整主题校验；不能只修改依赖版本号。

## 仓库结构

```text
jishuya-theme-kit/
├─ apps/studio/                    # 固定中性外壳与 iframe 主题预览
├─ packages/theme-kit/             # Recipe、适配器、运行时、配置 API 和同步 CLI
├─ sources/                        # 仓库内可复现的归一化主题源数据
├─ generated/catalogs/             # 官方变量目录与版本信息
├─ public/generated-themes/        # 开发和 Studio 使用的主题资源
├─ templates/theme-consumer/       # 业务项目消费模板
├─ scripts/                        # 导入、生成、导出和校验脚本
├─ tests/visual/                   # Playwright 主题矩阵测试
└─ docs/                           # 架构、接入、兼容与阶段报告
```

## 当前状态与边界

- 仓库内 82 套主题、Theme Studio、发布导出和自动验收已经完成。
- Clip 在第二阶段完成了**默认关闭、失败可回退**的试点接入，旧主题实现仍然保留。
- XianYuAssistant 和其他业务项目尚未接入；本仓库不会自动修改任何业务项目。
- [`@jishuya-ui/theme-kit@0.1.0`](https://www.npmjs.com/package/@jishuya-ui/theme-kit) 已发布到公开 npm registry，并通过 82 套包内资源、独立安装和按需同步验收。
- Inspired 主题只迁移可复用的视觉意图，不复制第三方 Logo、插画、商标素材或无授权字体文件。

## 文档

- [架构与产物边界](docs/ARCHITECTURE.md)
- [npm 包按需主题接入](docs/USING-THEMES.md)
- [Clip 兼容与试点接入](docs/CLIP-COMPATIBILITY.md)
- [三阶段路线图](docs/ROADMAP.md)
- [第一阶段报告](docs/PHASE-ONE-REPORT.md)
- [第二阶段报告](docs/PHASE-TWO-REPORT.md)
- [第三阶段报告](docs/PHASE-THREE-REPORT.md)
