# Product

## Register

product

## Platform

web

## Users

主要用户是维护 Clip、XianYuAssistant 等 Vue 前端项目的开发者。他们需要在相同技术栈中稳定复用主题，并能快速检查 Arco、Naive UI 与 VXETable 的一致性。

## Product Purpose

项目集中维护主题定义、官方组件库适配器、构建产物和可视化验证工作台。成功意味着一个主题只定义一次，就可以在多个项目中按同一个主题 ID 使用，并且依赖升级时能够发现变量变化。

## Positioning

一份可审计的主题定义，同时生成 Arco、Naive UI、VXETable 和项目语义变量的生产产物。

## Brand Personality

专业、克制、可靠。工作台强调比较、验证和重复操作效率，不使用营销式视觉包装。

## Anti-references

不把主题降级成单一品牌色调色板；不依赖散落的组件选择器覆盖；不让 74 套主题演变为互相复制的巨型变量文件。

## Design Principles

1. 主题源码表达设计意图，构建产物表达组件库细节。
2. 官方变量基线、主题母版和单主题补丁有明确优先级。
3. 同一主题在三个组件库中保持语义一致，VXETable 只改变颜色。
4. 主题切换必须可预览、可验证、可按需加载。
5. 依赖版本变化必须通过自动检查显式暴露。

## Accessibility & Inclusion

主题构建至少检查正文文字与主要表面的对比度。工作台支持键盘焦点、窄屏布局，并避免仅依赖颜色表达主题状态。
