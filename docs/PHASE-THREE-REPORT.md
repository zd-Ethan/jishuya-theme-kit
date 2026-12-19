# 第三阶段报告

> 本文保留第三阶段的包版本、主题数量和验收数据。0.2.0 的主题范围和验证命令见[版本说明](../README.md)，业务项目可参考[接入指南](USING-THEMES.md)。

## 1. 范围与边界

第三阶段只修改 `D:\project\jishuya-theme-kit`，没有修改 Clip、XianYuAssistant 或其他业务项目。它解决的是主题仓库自身的发布和复制能力，不是业务项目迁移。

已完成：

- Theme manifest 升级为 v2，记录包版本、资源版本和每个资源的 SHA-256。
- 新增 `naive-overrides.json`，运行时不再依赖 Vite 对 public `.mjs` 的动态导入行为。
- 新增按主题 ID 的内容哈希导出流程。
- 新增消费模板，说明静态资源复制、Naive Provider 回调和旧主题回退边界。
- 新增发布清单、内容哈希资源校验和第三阶段聚合命令。
- 扩充 Studio 三组件库预览矩阵，覆盖操作、表单、选择、导航、反馈、浮层、加载、空态、表格状态和分页。
- 新增 82 套主题在 1440px、1024px、390px 三视口的浏览器门禁。
- 新增 246 张全页截图与 SHA-256 清单的按需基线生成命令。
- 修正 Arco 与 Naive UI 实色状态按钮的文字色，并验证默认、悬停和按下状态对比度。
- 新增携带全部 82 套主题的 npm 包布局、TypeScript 配置 API 和 `jishuya-theme-kit sync` 按需同步 CLI。
- 同步 CLI 校验主题 ID、输出路径、manifest 和资源 SHA-256，只复制业务项目配置的主题。
- `@jishuya-ui/theme-kit@0.1.0` 已发布到公开 npm registry，并通过独立安装、公开入口导入、三主题按需同步和生产依赖审计。

## 2. 新增命令

```powershell
# 生成开发目录中的稳定文件名资源。
npm run generate:themes

# 导出到 generated/release/themes/，文件名包含内容哈希。
npm run export:themes

# 检查发布清单、路径安全和全部资源 SHA-256。
npm run validate:release

# 全量第三阶段验收。
npm run check:phase-three

# 单独执行 82 套主题三视口浏览器门禁。
npm run check:visual

# 按需生成 246 张全页截图与哈希清单。
npm run capture:visual-baselines

# 构建、导出并暂存 npm 包的 82 套主题资源。
npm run prepare:theme-package

# 验证 TypeScript 配置和按需同步。
npm run validate:theme-package
```

可通过 `THEMES` 导出白名单，例如：

```powershell
$env:THEMES='light,dark,inspired-linear'
npm run export:themes
```

可通过 `THEME_EXPORT_DIR` 指定输出目录。默认输出位于 `generated/release/`，已加入 Git 忽略，不会把发布大文件误提交到源码仓库。

## 3. 资源版本化

开发资源仍使用稳定文件名，便于 Studio 和本地联调。发布导出会把每套主题的七类资源改名为内容哈希形式，例如：

```text
themes/inspired-linear/arco.10ff94a10458.css
themes/inspired-linear/semantic.26e5707dc509.css
themes/inspired-linear/naive-overrides.cd9b49ce39ac.json
themes/inspired-linear/vxe-colors.8e8abdf99ff0.css
```

每套主题的 `manifest.json` 会同步记录实际文件名和完整哈希。`ThemeRuntime` 先读取 manifest，再加载其中的 Arco、semantic、VXE 和 Naive JSON；对旧 manifest 没有 `naive-overrides.json` 的情况，仍保留 `.mjs` 动态导入回退。

## 4. npm 包与消费边界

模板位于 `templates/theme-consumer/`，包括：

- `theme-kit.config.ts` 主题白名单和静态输出目录示例。
- 显式 `jishuya-theme-kit sync` 同步步骤。
- `ThemeRuntime`、Naive overrides 和失败回退示例。
- 没有任何 Clip 或 XianYuAssistant 的路径、业务组件或自动修改脚本。

npm 安装包包含全部 82 套主题，当前试包约 4.60MB，解压后约 41.14MB。业务项目的构建目录只包含配置选择的主题，浏览器也只加载当前主题。模板不会自动写入业务项目；未来接入仍需由用户单独发起任务并明确功能开关和回滚策略。

## 5. 自动与浏览器验收

`npm run check:phase-three` 已通过：

- 82 套 Recipe、适配器和稳定开发产物校验。
- Theme Kit 与 Studio 类型检查、Lint 和生产构建。
- 82 套内容哈希发布资源导出与 SHA-256 校验。
- 发布清单版本、包版本、主题 ID、路径安全和明暗来源一致性校验。
- 82 套主题在桌面、平板和手机共 246 组运行时切换检查。
- Arco 与 Naive UI 的实色按钮、输入和选择表面实际计算颜色对比度检查。
- Studio 页面级横向溢出、组件区存在性、资源失败、脚本错误、浮层和表格交互检查。

manifest v2 首次生成会使 82 套旧缓存全部失效；随后再次执行 `npm run generate:themes` 用时约 2.8 秒并达到 82/82 缓存命中。新增 Naive JSON 后，单主题 gzip 为 60,374 至 61,337 B，平均 60,959 B，仍低于 150KB 门槛。

浏览器回归覆盖两条资源路径与完整组件矩阵：

- Studio 直接使用 `public/generated-themes/`：浅色 `light` 加载成功，切换 `inspired-linear` 成功，页面无主题资源 4xx。
- 将同一请求映射到 `generated/release/themes/`：`inspired-linear` 成功加载哈希 CSS 文件名并切换，页面无 4xx。
- Studio 开发资源路径：全部 82 套主题在 1440px、1024px、390px 三个视口通过组件矩阵门禁，单次全量运行约 2.9 分钟。
- 深色输入等透明表面先与祖先背景合成，再计算最终文字对比度；主题 ID 更新后等待组件样式稳定，避免审计切换过渡的中间帧。

当前运行时入口约 1.56KB gzip，主题包根入口约 28.24KB gzip。Studio 预览入口仍有约 744.37KB gzip 的 Vite 大块提示，这是内部三组件库演示代码，不进入业务主题运行时。

## 6. 未执行事项

- 没有修改 Clip 的默认开关、旧 CSS、设置页或依赖声明。
- 没有接入 XianYuAssistant。
- Clip 安装时报告的 16 个既有依赖审计问题没有做强制升级。
