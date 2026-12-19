# 架构与产物边界

## 1. 核心原则

一套主题只维护一份 `ThemeRecipe`。Recipe 表达颜色、排版、形状、密度、层级和少量组件特征；构建器负责把这些设计意图展开成三个组件库和业务组件真正消费的产物。

构建优先级固定为：官方变量基线、主题母版、单主题 Recipe。Arco 与 Naive UI 接收完整设计维度；VXETable 是例外，只从颜色语义生成白名单内的变量，不接收圆角、边框宽度、尺寸、间距和阴影。

```mermaid
flowchart LR
  A["归一化源数据"] --> B["Theme Recipe"]
  C["官方变量目录"] --> D["主题构建器"]
  E["7 类主题母版"] --> B
  B --> D
  D --> F["Arco 共享样式与主题变量"]
  D --> G["Naive overrides"]
  D --> H["VXE 颜色 CSS"]
  D --> I["项目语义 CSS"]
  F --> J["ThemeRuntime 原子提交"]
  G --> J
  H --> J
  I --> J
```

## 2. 源数据与 Recipe

`scripts/import-sources.ts` 将 Clip 源主题和 `awesome-design-md` 的 74 份资料归一化到仓库内 `sources/normalized/`。解析器兼容合法 YAML、非标准 frontmatter 和纯 Markdown；`sources/source-manifest.json` 为每条来源记录相对路径、SHA-256、导入时间和归一化文件。

正式生成只读取仓库内数据，不依赖外部绝对路径。74 套 Inspired 主题使用 `inspired-*` ID，不复制 Logo、插画和字体文件。首批 10 套保留人工精调 Recipe，其余 64 套使用人工审核的外观、母版和关键颜色元数据生成 Recipe。

0.2.0 在原有 82 套主题上新增 790 套 Stringers 主题。`scripts/import-stringers.ts` 将 300 份品牌规范和 301 份移动风格规范归一化为 [Stringers 配方输入](../sources/stringers-recipe-inputs.json)。移动规范按来源实际提供的明暗版本生成 490 套 PC 主题。日常构建直接读取仓库中的配方。

## 3. 源码职责

| 位置 | 职责 |
|---|---|
| `packages/theme-kit/src/types.ts` | Theme Recipe、目录项和 manifest 契约 |
| `packages/theme-kit/src/archetypes.ts` | 7 类主题母版的默认设计意图 |
| `packages/theme-kit/src/presets/clip.ts` | Clip 现有 8 套 Recipe |
| `packages/theme-kit/src/presets/inspired*.ts` | Inspired 74 套 Recipe 与生成元数据 |
| `packages/theme-kit/src/presets/stringers.ts` | Stringers 300 套品牌灵感和 490 套移动风格适配主题 |
| `packages/theme-kit/src/categories.ts` | Studio 与同步器共用的 40 个分类及标签匹配规则 |
| `packages/theme-kit/src/factory.ts` | 母版、颜色补丁与统一对比度修正 |
| `packages/theme-kit/src/adapters/` | Arco、Naive、VXE 和语义变量生成 |
| `packages/theme-kit/src/runtime/` | 主题预加载、原子提交、重置和失败保留旧主题 |
| `packages/theme-kit/src/config.ts` | 全量、分类或 ID 选择，输出目录和公开地址配置 |
| `packages/theme-kit/src/sync.ts` | 包内资源校验与按需同步实现 |
| `scripts/` | 源数据导入、变量目录提取、生成、报告和校验 |
| `generated/catalogs/` | 固定依赖版本的官方变量目录 |
| `generated/theme-*-report.json` | 体积、Recipe 差异与母版影响报告 |
| `public/generated-themes/` | Studio 与业务项目可部署的主题资源 |

## 4. 包入口

`scripts/pack-split.ts` 从已校验的完整版 `@jishuya-ui/theme-kit` 生成三个独立包 `theme-arco`、`theme-naive`、`theme-vxe`。每个单库版内置 CLI、配置、运行时、目录、本库资源和可选的语义 CSS。同步时 CLI 按包名确定默认适配器，检查版本和所选资源的 SHA-256，只写出启用的文件和对应清单。单库版默认只启用本库。完整版未指定 `adapters` 时保留七份产物。

- `@jishuya-ui/theme-kit` 提供 872 套主题目录、分类、Recipe 查询和基础类型，适合开发主题工具。
- `@jishuya-ui/theme-kit/arco`：Arco Less 变量生成。
- `@jishuya-ui/theme-kit/naive`：Naive `GlobalThemeOverrides` 和审计报告。
- `@jishuya-ui/theme-kit/vxe`：VXE 颜色变量和白名单。
- `@jishuya-ui/theme-kit/runtime`：浏览器主题切换运行时。
- `@jishuya-ui/theme-kit/config`：`theme-kit.config.ts` 的类型与定义函数。

`allThemes` 与 `themeCatalog` 包含完整集合，`phaseOneThemes` 等旧导出保留为兼容别名。业务前端通过同步生成的 `catalog.json` 显示选项，仅从 `/runtime` 入口引入切换逻辑，避免把完整 Recipe 带入前端。组件库为可选 peer dependencies，运行时会读取所选主题的 Naive JSON，未使用 Naive UI 的项目可省略 Provider 回调。

## 5. 单主题产物

`scripts/arco-css.ts` 对比全目录的 Less 编译结果，保留选择器、组件局部颜色引用和 `!important`，仅将随主题变化的值提取为变量。构建时逐套还原原文并校验。`public/generated-themes/arco-base.css` 只生成一份，发布时使用内容哈希文件名。`arcoBase.file` 相对 `catalog.json`，`assets.arco` 相对主题清单。运行时复用同一哈希的样式节点，兼容没有 `arcoBase` 的旧版完整 CSS。

每个 `public/generated-themes/{theme-id}` 目录包含 7 类开发资源和 1 个清单文件：

| 文件 | 消费者 |
|---|---|
| `semantic.css` | 项目自有组件 |
| `arco.css` | Arco 当前主题变量 |
| `arco-vars.less` | 构建审计或二次编译 |
| `naive-overrides.mjs` | `NConfigProvider` |
| `naive-overrides.json` | `ThemeRuntime` 的跨服务器运行时对象 |
| `naive-token-report.json` | 变量覆盖审计，不进入运行时 |
| `vxe-colors.css` | VXE PC UI 与 VXETable |
| `manifest.json` | 运行时、版本和来源追踪 |

构建缓存键包含 Recipe、组件库版本和生成器源码哈希。适配器代码变化会自动使旧产物失效。构建还输出每套主题相对母版的差异和母版影响主题清单，便于评审共享规则变更。

产物 manifest 从第二版开始记录 Theme Kit 包版本、资源版本和每个文件的 SHA-256。`npm run export:themes` 会把稳定开发资源导出到 `generated/release/themes/`，将七类资源改名为内容哈希文件名，并同步更新 manifest；`npm run validate:release` 会逐个校验发布清单、文件路径和内容哈希。

`npm run prepare:theme-package` 将全部 872 套已校验资源暂存到 npm 包的 `themes/{theme-id}`。业务项目通过 `theme-kit.config.ts` 选择主题。`npx jishuya-theme-kit sync` 分批校验选中资源的哈希，再复制静态资源并生成 `catalog.json`。`themes: 'all'` 适用于提供完整选择器的项目，也可以[按分类和 ID 缩小部署范围](USING-THEMES.md)。

## 6. 对比度与变量边界

主题工厂统一检查主要、次要、弱化和按钮文字。文字与实际背景未达到 4.5:1 时，构建器沿当前色相向黑或白调整，选择满足阈值且变化更小的结果。校验脚本会再次检查最终 Recipe 和生成产物。

VXE 产物必须通过颜色变量白名单。任何尺寸、圆角、间距、边框宽度或阴影变量进入 `vxe-colors.css` 都会导致验收失败。

## 7. 运行时提交与回退

`ThemeRuntime` 读取所选主题的 `manifest.json`，并行加载清单中的运行时资源。只有启用了 Naive UI 才加载配色并执行宿主回调。资源就绪后，按 Arco、语义、VXE 的顺序插入已选择的样式，在同一任务内移除旧样式并更新对应属性。

宿主回调串行执行，加载失败时保留已提交的主题。新请求会取消尚未完成的加载，重复选择当前主题时直接返回已有清单。业务项目退出运行时时调用 `reset()` 取消请求、卸载样式并清理 Theme Kit 属性。宿主随后清空 Naive overrides，再执行旧主题逻辑。

## 8. Studio 与业务项目边界

Studio 外壳永远使用固定中性变量。完整 Arco CSS、Naive Provider、VXE 和弹层都运行在 iframe 内，因此主题字体、圆角和全局选择器不会污染目录与工具栏。

Studio 目录首批渲染 40 个选项，滚动到末尾附近时继续追加。筛选后返回首项，聚焦选项后按 `End` 可到达最后一项。

Studio 支持单主题和双 iframe 对比、A/B 选择、搜索、来源与母版筛选、分类多选、交换、重新加载、视口切换和 Recipe 变量差异摘要。预览矩阵覆盖 Arco 与 Naive UI 的操作、表单、选择、导航、反馈、浮层、加载和空态，以及 VXETable 的工具栏、输入、选择、行状态和分页。Studio 只消费真实生成产物，不维护第二份演示用主题映射。

浏览器测试在测试页禁用过渡效果，等主题 ID 和组件样式生效后读取实际计算颜色，避免把切换中的过渡色误判为最终颜色。

Clip 当前通过默认关闭的环境开关试用 Theme Kit，旧主题实现仍是回退路径。正式替换 Clip 旧实现或接入其他业务项目不属于当前三阶段的自动执行范围，必须由用户另行发起任务。
