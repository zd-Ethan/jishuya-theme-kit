# 第三阶段报告

## 1. 范围与边界

第三阶段只修改 `D:\project\jishuya-theme-kit`，没有修改 Clip、XianYuAssistant 或其他业务项目。它解决的是主题仓库自身的发布和复制能力，不是业务项目迁移。

已完成：

- Theme manifest 升级为 v2，记录包版本、资源版本和每个资源的 SHA-256。
- 新增 `naive-overrides.json`，运行时不再依赖 Vite 对 public `.mjs` 的动态导入行为。
- 新增按主题 ID 的内容哈希导出流程。
- 新增消费模板，说明静态资源复制、Naive Provider 回调和旧主题回退边界。
- 新增发布清单、内容哈希资源校验和第三阶段聚合命令。
- `@jishuya/theme-kit` 已移除 `private` 限制，具备内部包发布准备条件；没有执行真实 registry 发布。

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

## 4. 模板与复制边界

模板位于 `templates/theme-consumer/`，包括：

- 静态资源复制和版本配对说明。
- `ThemeRuntime`、Naive overrides 和失败回退示例。
- 没有任何 Clip 或 XianYuAssistant 的路径、业务组件或自动修改脚本。

模板只提供复制参考，不会写入业务项目。未来要接入任何项目，必须由用户单独发起接入任务并明确资源部署和回滚策略。

## 5. 自动与浏览器验收

`npm run check:phase-three` 已通过：

- 82 套 Recipe、适配器和稳定开发产物校验。
- Theme Kit 与 Studio 类型检查、Lint 和生产构建。
- 82 套内容哈希发布资源导出与 SHA-256 校验。
- 发布清单版本、包版本、主题 ID、路径安全和明暗来源一致性校验。

manifest v2 首次生成会使 82 套旧缓存全部失效；随后再次执行 `npm run generate:themes` 用时约 2.8 秒并达到 82/82 缓存命中。新增 Naive JSON 后，单主题 gzip 为 60,068 至 61,004 B，平均 60,627 B，仍低于 150KB 门槛。

浏览器回归覆盖两条资源路径：

- Studio 直接使用 `public/generated-themes/`：浅色 `light` 加载成功，切换 `inspired-linear` 成功，页面无主题资源 4xx。
- 将同一请求映射到 `generated/release/themes/`：`inspired-linear` 成功加载哈希 CSS 文件名并切换，页面无 4xx。

当前运行时入口约 1.56KB gzip，主题包根入口约 28.24KB gzip。Studio 预览入口仍有约 668KB gzip 的 Vite 大块提示，这是内部三组件库演示代码，不进入业务主题运行时。

## 6. 未执行事项

- 没有执行 npm registry 发布，内部 registry 地址和访问权限尚未指定。
- 没有修改 Clip 的默认开关、旧 CSS、设置页或依赖声明。
- 没有接入 XianYuAssistant。
- Clip 安装时报告的 16 个既有依赖审计问题没有做强制升级。
