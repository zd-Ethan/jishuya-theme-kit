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

- 桌面端使用 280px 左侧目录、固定顶部摘要和可滚动 iframe 预览区。
- 窄屏下主题目录变为顶部区域，预览 iframe 占满剩余宽度。
- iframe 内部并排展示 Arco、Naive UI、VXETable；第二阶段支持两个 iframe 对比不同主题。

## Interaction

- 主题搜索和来源筛选始终可见。
- 预览 iframe 只加载真实构建产物，不使用 Studio 专属主题映射。
- 完整 Arco CSS 加载成功后，再在同一提交点更新语义变量、Naive Provider 和 VXE 明暗模式。
- 加载失败时保留上一主题并显示错误，不展示半套主题。
