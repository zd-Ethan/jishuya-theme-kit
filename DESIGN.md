---
version: 1
name: Jishuya Theme Studio
description: A quiet, dense developer workbench with an isolated preview sandbox for reusable component-library themes.
colors:
  shell: fixed-neutral
  preview: active-theme
typography:
  ui: system-ui
rounded:
  shell: fixed-neutral
  preview: active-theme
components:
  theme-list: searchable compact navigation
  preview-frame: isolated iframe for generated theme artifacts
---

## Visual Direction

工作台使用固定、克制的中性外壳。被测主题只在 iframe 预览沙箱内生效，确保极端圆角、硬边框、字体和完整 Arco CSS 不会改变主题目录、操作栏和比较工具。

## Layout

- 桌面端使用 292px 左侧目录、固定顶部摘要和可滚动 iframe 预览区。
- 窄屏下主题目录变为顶部区域，预览 iframe 占满剩余宽度。
- iframe 内部展示 Arco、Naive UI 和 VXETable。对比模式使用两个 iframe 分别展示 A、B 主题。

## Interaction

- 主题目录支持搜索、来源、母版和分类筛选。多选分类取并集，可一键清空。长目录需支持键盘导航和滚动定位。
- 预览 iframe 只加载真实构建产物，不使用 Studio 专属主题映射。
- 并行加载所选主题的 Arco、语义和 VXE 样式及 Naive overrides，全部就绪后统一切换。
- 加载失败时保留上一主题并显示错误，不展示半套主题。
