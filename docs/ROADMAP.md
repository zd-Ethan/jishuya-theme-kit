# 主题系统三阶段落地计划

> 三个阶段已完成。下文保留当时的 82 套主题范围和验收目标。0.2.0 将目录扩展到 872 套，新增分类同步和全量接入示例。请参阅[版本说明](../README.md)和[接入指南](USING-THEMES.md)。

## 1. 目标与固定边界

最终维护 74 套 `awesome-design-md` 外部主题和 8 套 Clip 内置主题，共 82 套可复用主题。主题源码统一使用 Theme Recipe，构建阶段生成 Arco、Naive UI、VXETable 和项目自身需要的主题产物。

固定边界：

- Arco 与 Naive UI 适配颜色、字体、基础字号、密度、边框、圆角、阴影和关键组件变量。
- VXETable 只适配颜色，不修改圆角、边框宽度、行高、间距、尺寸和阴影结构。
- 不修改业务组件，不改变现有弹窗封装，不处理组件库 class 前缀问题。
- 每个主题只实现资料中明确存在的明色或暗色外观，不自动扩展成明暗双模式。
- 外部主题统一使用 `inspired-*` ID 和“Inspired”显示元数据，不复制商标、Logo、插画和无授权字体文件。
- Clip 现有 8 个主题 ID 保持不变，确保本地存储、URL 参数和用户偏好兼容。

## 2. 仓库与包边界

仓库采用两个 workspace，避免 Theme Studio 的依赖和构建逻辑进入主题运行时包。

```text
jishuya-theme-kit/
├─ apps/
│  └─ studio/                       # 固定中性外壳和 iframe 主题预览
├─ packages/
│  └─ theme-kit/
│     ├─ src/catalogs/              # 官方变量目录与版本信息
│     ├─ src/archetypes/            # 主题母版
│     ├─ src/presets/clip/          # Clip 现有 8 套
│     ├─ src/presets/inspired*.ts   # awesome-design-md 74 套
│     ├─ src/adapters/              # Arco、Naive、VXE 适配器
│     ├─ src/runtime/               # 原子切换、缓存和持久化
│     └─ src/exporter/              # 按主题导出
├─ sources/
│  ├─ normalized/                   # 仓库内可复现的主题源数据
│  └─ source-manifest.json          # 原始路径、日期和内容哈希
├─ scripts/                         # 导入、生成、校验和快照脚本
├─ generated/catalogs/              # 可提交审查的变量清单
├─ public/generated-themes/         # Studio 与业务项目使用的构建产物
└─ docs/                            # 架构、升级和迁移说明
```

包提供独立子路径入口：

```text
@jishuya-ui/theme-kit
@jishuya-ui/theme-kit/arco
@jishuya-ui/theme-kit/naive
@jishuya-ui/theme-kit/vxe
@jishuya-ui/theme-kit/runtime
```

Vue 和三个组件库由宿主项目提供，主题包使用 peer dependencies。Naive、VXE 适配器是可选入口，不要求未使用对应组件库的项目安装额外依赖。Studio workspace 自己安装全部组件库用于验证。

## 3. 版本支持矩阵

第一阶段必须同时验证当前两个真实项目的依赖组合：

| 项目 | Vue | Arco | Naive UI | VXE PC UI | VXETable |
|---|---|---|---|---|---|
| Clip | 3.6.0 RC | 2.58.x | 2.44.x | 4.13.x | 4.18.x |
| XianYuAssistant | 3.5.x | 2.58.x | 未安装 | 4.15.x | 4.19.x |

约束：

- Arco 先锁定 2.58.x 变量基线。
- Naive UI 先锁定 2.44.x，适配器保持可选。
- VXE 同时维护 4.18/4.13 和 4.19/4.15 两组颜色变量清单。
- VXE 新版本出现的新颜色变量必须有默认语义映射，旧版本不存在的变量不输出错误。
- 组件库升级先更新变量目录并通过 diff，不允许仅修改版本号。

## 4. 核心主题模型

主题构建优先级固定为：

1. 对应组件库版本的官方浅色或深色变量基线。
2. 可复用主题母版，例如精密、柔和、企业、终端、沉浸和复古。
3. 单主题 Theme Recipe，表达可迁移的设计意图。
4. 少量 Arco 或 Naive UI 专属补丁。
5. 构建器展开为组件库实际使用的产物。

源码只维护主题意图和差异。完整性定义为“官方基线加主题差异后，每个受支持变量都有最终值”，不要求在源码中复制所有官方默认变量。

### 4.1 Theme Recipe 必填内容

- 身份：ID、名称、描述、来源、母版和明暗类型。
- 颜色：主色交互阶、页面和浮层、文字层级、边框层级、状态色和焦点色。
- 字体：UI 字体、等宽字体、基础字号、行高、常规和强调字重。
- 形状：小中大圆角和边框宽度。
- 密度：Tiny、Small、Medium、Large 控件高度和内部间距等级。
- 层级：低、中、高三档阴影。
- 组件特征：Button、Input、Select、Menu、Tabs、Card、Popover、Modal 等官方变量补丁。
- 兼容信息：数据来源、字体替代、组件库版本和最后验证版本。

### 4.2 安全范围

- 基础 UI 字号限定为 12px 至 16px。
- 常规控件高度限定为 24px 至 44px。
- 全局边框宽度限定为 0px 至 2px。
- 通用卡片和面板圆角限定为 0px 至 16px；胶囊和圆形只允许出现在明确的组件特征中。
- Theme Recipe 不包含页面布局、业务组件 class、业务文案和项目专属选择器。
- 修改主题母版会触发所有引用主题的快照差异，必须作为显式主题版本变更审查。

## 5. 单主题构建产物

```text
themes/{theme-id}/
├─ semantic.css              # 项目自有组件使用的语义变量
├─ arco.css                  # 官方 Less 编译得到的完整 Arco CSS
├─ arco-vars.less            # 最终采用的 Arco 变量，便于审计
├─ naive-overrides.mjs       # NConfigProvider 使用的 GlobalThemeOverrides
├─ naive-token-report.json   # 官方基线与 overrides 合并后的审计报告
├─ vxe-colors.css            # 只包含当前 VXE 版本支持的颜色变量
└─ manifest.json             # ID、来源哈希、明暗、版本、校验摘要
```

Naive UI 的运行时产物保持官方 `GlobalThemeOverrides` 形式。由于组件主题包含 `self()` 和 peers，不把完整 Naive Theme 对象强行序列化；JSON 文件只用于审计最终变量覆盖情况。

提交策略：

- 提交 Theme Recipe、归一化源数据、官方变量目录和 manifest。
- 完整 Arco CSS、Studio 预览产物和视觉快照由 CI 或发布任务生成，不长期提交进 Git。
- Release 可以保存全部主题产物，但普通项目只导出启用主题白名单。

## 6. Theme Studio 隔离方案

Studio 是内部开发工具，不作为最终用户设置页。

- Studio 外壳使用固定中性主题，不跟随被测主题变化。
- 被测主题在独立 iframe 中运行，完整 Arco CSS 不得污染 Studio 外壳。
- Arco、Naive UI、VXETable 和它们的 Popover、Select、Tooltip 等 Portal 都在同一 iframe 内渲染。
- 预览 iframe 加载真实生成产物，不使用另一套仅供 Studio 的主题映射。
- 第一阶段支持单主题预览；第二阶段增加双 iframe 并排比较和差异摘要。
- iframe 加载失败时保留上一主题，并显示明确错误，不展示半套主题。

真实项目运行时仍采用全局主题切换：先预加载目标 Arco CSS，加载成功后在同一提交点更新 Arco 样式表、Naive Provider、VXE 明暗标记和项目语义变量。

## 7. 第一阶段：架构验证与首批 18 套

### 7.1 主题范围

迁移 Clip 现有 8 套：

- `light`
- `slate-light`
- `naive-light`
- `jade-light`
- `mint-light`
- `dark`
- `graphite`
- `forest-dark`

首批适配 10 套外部主题：

- `inspired-airbnb`
- `inspired-linear`
- `inspired-ibm`
- `inspired-bmw`
- `inspired-spotify`
- `inspired-dell-1996`
- `inspired-stripe`
- `inspired-warp`
- `inspired-nintendo-2001`
- `inspired-apple`

这组主题用于覆盖柔和、精密、企业、汽车、沉浸、金融、终端、复古和极简等差异。Spotify 同时验证非统一 frontmatter 的归一化流程。

### 7.2 实施顺序

1. 将仓库调整为 `apps/studio + packages/theme-kit` 两个 workspace。
   验证：Studio 构建和主题包构建互不包含对方的运行时依赖。

2. 提取官方变量目录并建立版本支持矩阵。
   验证：Arco Less/CSS 变量、Naive 公共和组件变量、两组 VXE 颜色变量都带版本和哈希。

3. 先完成四主题纵向切片：Clip `light`、Clip `dark`、Airbnb、Linear。
   验证：一套流程贯通 Theme Recipe、三个适配器、构建产物、iframe 预览和运行时切换。

4. 完成 Clip 其余 6 套和外部其余 8 套。
   验证：每套主题除颜色外，至少在字体、密度、边框、圆角、阴影或组件特征中体现两个维度。

5. 建立固定中性 Studio 和 iframe 预览矩阵。
   验证：极端圆角、硬边框和深色主题不会改变 Studio 外壳，Portal 不逃逸到父页面。

6. 建立自动校验和分层快照。
   验证：类型、Lint、主题构建、变量覆盖、对比度、产物白名单和代表性截图通过。

7. 对 Clip 做只读兼容验证。
   验证：旧实现、现有 8 个 ID、默认回退、本地存储语义和编辑器/桌面深浅映射保持一致。

8. 形成第一阶段体积和性能决策报告。
   验证：记录单主题编译耗时、缓存命中、未压缩和 gzip 体积、主题切换耗时及失败回退。

### 7.3 第一阶段体积门槛

- 主应用 JS 不包含任何完整 Arco 主题 CSS。
- 首屏只加载默认主题和轻量主题目录。
- 单次新主题切换新增传输目标不超过 150KB gzip；超过时必须先优化再扩展 64 套。
- 构建器支持启用主题白名单和基于依赖版本、Recipe 哈希的增量缓存。
- npm 包包含全部 82 套完整产物；业务项目通过配置只同步白名单主题，浏览器只加载当前主题。

### 7.4 第一阶段完成门槛

- 18 套主题全部生成规定产物。
- Studio 外壳与预览主题完全隔离。
- Arco 编译期变量、Naive Overrides 和 VXE 颜色变量都经过覆盖报告验证。
- VXE 产物通过白名单检查，不包含尺寸、圆角、间距、边框宽度和阴影结构变量。
- Clip 只读兼容契约通过，未提前修改业务项目。
- 正文文字达到 4.5:1，较大文字达到 3:1；透明色先与实际背景合成后再计算。
- 体积与主题切换性能没有触发第一阶段门槛。

## 8. 第二阶段：扩展剩余 64 套并试点接入 Clip

> 状态：已完成。第二阶段只验证可回退的新运行时接入，不在同一阶段删除 Clip 旧主题职责。

### 8.1 数据归一化

- 导入 `awesome-design-md` 时通过 `--source` 指定外部路径。
- 归一化结果、原始相对路径、导入日期和内容哈希写入仓库内 `sources/`。
- 正式构建只读取仓库内源数据，不依赖 `D:\XT\...` 绝对路径。
- 页面级 spacing 和营销组件描述只作为主题意图，不直接映射为业务布局。

### 8.2 Recipe 扩展

- 首批 10 套保留人工精调 Recipe；剩余 64 套通过人工审核的来源、外观、母版、主色、画布色和正文色元数据生成。
- 生成器将源资料中的字体、圆角和间距意图归一到安全范围，再交给组件库适配器展开。
- 同一母版允许共享规则，但每套主题必须保留可辨识的颜色、字体或组件特征。
- 颜色对比度由主题工厂统一修正，最终校验正文、次要、弱化和按钮文字均达到 4.5:1。

### 8.3 自动化补强

- 生成官方变量覆盖率、未知变量和版本差异报告。
- 组件库变量新增、删除或改名会阻断构建。
- 增加双主题并排比较、A/B 选择、组合筛选和变量差异摘要。
- 对共享母版变更显示所有受影响主题，禁止无提示批量改变主题外观。

### 8.4 Clip 试点接入

- 增加默认关闭的 `VITE_CLIP_THEME_KIT_ENABLED` 功能开关和可配置资源地址。
- 开启后使用 `ThemeRuntime` 加载生成产物，关闭时完整沿用旧实现。
- 加载失败先调用 `reset()` 卸载新资源，再执行旧 `applyResolvedTheme()`。
- 保留 `base.css`、`component-theme-scales.css`、`naive-theme.ts`、8 个旧 ID、偏好键和 URL 参数。
- 不在第二阶段把 74 套 Inspired 主题直接暴露到 Clip 设置页。

### 8.5 第二阶段完成门槛

- 74 套外部主题全部可构建、切换和按需导出。
- 全部主题标记来源、母版、字体替代和验证版本。
- 主题构建不存在未知变量、缺失产物和非预期全局选择器。
- Clip 默认关闭的试点路径可加载新主题；关闭或加载失败时完整回退旧实现。
- Clip 旧主题 ID、用户偏好、URL 参数和桌面深浅映射保持兼容。
- 全量构建和视觉回归时间处于可接受范围，增量任务只处理受影响主题。

## 9. 第三阶段：发布、导出与长期维护（不改业务项目）

> 状态：仓库内实现已完成，`@jishuya-ui/theme-kit@0.1.0` 已于 2026-08-03 发布到公开 npm registry。业务项目接入仍需单独发起。

第三阶段的目标是把 Theme Kit 做成可复制、可审计、可发布的主题资源仓库。它不包含任何业务项目代码迁移；未来项目是否接入，必须由用户单独发起接入任务。

### 9.1 包和主题资源发布

- 发布公开 npm 包 `@jishuya-ui/theme-kit`，采用语义化版本。
- 运行时包、主题目录元数据和完整主题资源分开发布。
- 主题资源支持按 ID 和启用白名单导出。
- Release 包含变量目录 diff、视觉快照摘要、体积报告和迁移说明。

### 9.2 npm 包按需同步模板

- 提供最小运行时接入模板、TypeScript 配置和静态资源目录模板。
- npm 包携带全部主题，CLI 支持按主题 ID 或 `all` 同步 Arco、Naive UI、VXE 颜色和语义 CSS。
- 生成所选主题目录，明确宿主项目需要提供的组件库版本和 Provider 回调。
- 模板只放在 Theme Kit 仓库，不写入任何现有业务项目。

### 9.3 发布前质量与依赖维护

- 建立 82 套主题的完整视觉基线和版本差异报告。
- 组件库升级时重新提取官方变量目录，审查新增、删除和改名变量。
- 验证缓存、内容哈希、按需导出和失败回滚资源策略。
- 保持 Studio 作为内部验收工具，不把完整组件演示打进运行时包。

### 9.4 长期维护

- 主题切换失败时保留旧主题，不出现无样式页面。
- 已访问主题进入浏览器缓存，版本变化通过带哈希文件名失效。
- 新增主题只需要 Theme Recipe 和确有必要的库级补丁，不修改业务代码。
- 旧主题 ID、用户偏好和 URL 参数在约定兼容期内继续有效。
- 专有字体只记录替代方案，不进入发布物。

### 9.5 第三阶段完成门槛

- 稳定包、主题目录元数据和按 ID 导出流程可重复执行。
- 复制模板能在隔离示例项目中完成加载、切换和失败回退。
- 全量主题视觉基线、依赖变量 diff、体积报告和回滚报告可审计。
- 不修改 Clip、XianYuAssistant 或其他业务项目的源代码。
- 主题资源支持缓存、回滚、按需打包和独立版本追踪。
- 未来业务项目可以在单独授权后，通过内部包或单主题导出目录接入。

## 10. 分层测试策略

### 每次提交

- 全部主题执行 Schema、唯一 ID、颜色格式、变量覆盖、对比度和构建检查。
- 只生成被修改主题及其母版影响范围内的产物。

### 被修改主题

- 执行 Arco、Naive UI、VXETable 的完整组件状态矩阵。
- 检查默认、Hover、Focus、Active、Disabled、Loading、Success、Warning 和 Error。
- 检查 1440px、1024px 和 390px 三个视口。

### 每个母版代表主题

- 每次 PR 执行固定视觉回归。
- 覆盖浅色、深色、低饱和、高饱和、硬边框、高圆角和复古主题。

### 夜间或发布前

- 执行全部 82 套主题完整截图和产物体积报告。
- 检查主题切换失败回退、缓存命中和跨版本变量差异。

## 11. 已锁定决策

- 项目继续使用 `jishuya-theme-kit`。
- 最终主题总数按 82 套计算。
- 第一阶段主题范围保持 Clip 8 套加首批 10 套外部主题。
- Theme Studio 是固定中性外壳的内部工具，被测主题运行在 iframe 中。
- 第一阶段只验证 Clip 契约，第二阶段做默认关闭、可回退的试点接入。
- 第三阶段只发布和维护 Theme Kit；任何业务项目接入都另行立项，Naive UI 适配器保持可选。
