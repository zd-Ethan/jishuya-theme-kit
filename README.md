# Jishuya Theme Kit

面向 Arco Design Vue、Naive UI 和 VXETable 的可复用主题编译器与 Theme Studio。

## 当前状态

仓库内三阶段已经落地 82 套主题：74 套 Inspired 主题与 Clip 现有 8 套主题。所有主题都由 `ThemeRecipe` 生成完整 Arco、Naive UI、项目语义变量和仅含颜色的 VXETable 产物，并可在双 iframe Studio 中搜索、筛选和 A/B 对比。

Studio 已覆盖三组件库的操作、表单、选择、导航、反馈、浮层、加载、空态和表格状态。发布前浏览器门禁会在 1440px、1024px 和 390px 三个视口切换全部 82 套主题，检查组件区、横向溢出、实际表单与按钮对比度、资源失败和脚本错误。

Clip 已完成默认关闭的试点接入。显式开启功能开关后使用 `ThemeRuntime`，资源加载失败会卸载新主题并回退旧实现；原有 8 个 ID、用户偏好、URL 参数、旧 CSS、Naive overrides 和桌面窗口映射均保留。仓库内第三阶段不会自动修改 Clip、XianYuAssistant 或其他业务项目。

## 技术栈

- Vue 3 + TypeScript + Vite workspace
- Arco Design Vue 2.58.x
- Naive UI 2.44.x，可选适配器
- VXETable 4.18/4.19 + VXE PC UI 4.13/4.15 双版本颜色目录
- Less 负责生成完整 Arco 主题 CSS

仓库拆分为 `apps/studio` 和 `packages/theme-kit`。Studio 使用固定中性外壳，被测主题在 iframe 内运行；主题包通过 peer dependencies 使用宿主项目的组件库。

## 常用命令

```powershell
npm run dev:studio
npm run generate:themes
npm run export:themes
npm run validate:release
npm run validate:theme-artifacts
npm run check:phase-two
npm run check:visual
npm run capture:visual-baselines
npm run check:phase-three
```

浏览器检查默认使用本机 Chrome。`check:visual` 执行可重复的 82 套主题三视口门禁；`capture:visual-baselines` 额外生成 246 张全页截图和 SHA-256 清单到忽略目录 `artifacts/theme-baselines/`。

使用 `THEMES` 环境变量只生成业务项目需要的主题：

```powershell
$env:THEMES='light,dark,inspired-linear'
npm run generate:themes
```

## 文档

- [三阶段路线图](docs/ROADMAP.md)
- [架构与产物边界](docs/ARCHITECTURE.md)
- [单主题复制与项目接入](docs/USING-THEMES.md)
- [Clip 兼容与试点接入](docs/CLIP-COMPATIBILITY.md)
- [第二阶段报告](docs/PHASE-TWO-REPORT.md)
- [第三阶段报告](docs/PHASE-THREE-REPORT.md)
- [第一阶段报告](docs/PHASE-ONE-REPORT.md)
