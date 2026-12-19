# 第一阶段报告

> 本文保留第一阶段的验收数据。0.2.0 的主题范围和验证命令见[版本说明](../README.md)，业务项目可参考[接入指南](USING-THEMES.md)。

## 1. 已完成范围

- Clip 现有 8 套主题已转换为 Theme Recipe。
- `awesome-design-md` 首批 10 套差异主题已归一化并实现。
- 已建立 `neutral`、`soft`、`enterprise`、`terminal`、`immersive`、`precision`、`retro` 7 类母版。
- 每套主题生成 Arco、Naive UI、VXETable、项目语义变量和 manifest 共 7 类产物。
- Studio 使用固定中性外壳和 iframe 加载真实主题产物。
- Clip 兼容契约已实现，旧项目未被修改。

剩余 64 套外部主题、Clip 正式迁移和 XianYuAssistant 接入不属于第一阶段。

## 2. 官方变量基线

| 组件库 | 锁定版本 | 提取变量数 |
|---|---:|---:|
| Arco Design Vue | 2.58.0 | 328 |
| Naive UI | 2.44.1 | 578 |
| VXE PC UI / VXETable 旧组合 | 4.13.21 / 4.18.11 | 163 |
| VXE PC UI / VXETable 当前组合 | 4.15.4 / 4.19.17 | 175 |

VXE 当前组合比旧组合多 12 个颜色变量。生成器只输出白名单中的颜色变量。

## 3. 产物体积与构建

18 套完整产物的测量结果：

| 指标 | 最小 | 平均 | 最大 |
|---|---:|---:|---:|
| 单主题原始体积 | 489,430 B | 490,293 B | 490,699 B |
| 单主题 gzip 体积 | 58,707 B | 59,146 B | 59,410 B |
| 冷缓存单主题编译 | 295 ms | 408 ms | 645 ms |

冷缓存总编译时间为 7,348 ms。所有主题低于 150KB gzip 门槛。缓存键覆盖 Recipe、依赖版本和生成器源码，避免适配器变化后复用旧产物。

Studio 生产构建会包含三套组件库的完整演示代码，当前预览入口约 669KB gzip。它是内部验收工具，不进入主题运行时包，也不影响业务项目按主题加载的体积。

## 4. 自动检查

以下命令已通过：

```powershell
npm run extract:catalogs
npm run import:sources
npm run generate:themes
npm run validate:themes -- --artifacts
npm run check:phase-one
npm run build:packages
npm run build:studio
```

`validate:themes` 检查 Recipe、颜色格式、对比度、变量输出、VXE 白名单和完整产物；`validate:clip` 检查 8 套旧主题兼容契约。

## 5. 浏览器验收

浏览器视觉验收已覆盖 1440px、1024px 和 390px，以及浅色、深色、硬边、柔和、终端和复古代表主题。结果如下：

- 18 套主题逐一通过真实资源切换，没有主题加载错误。
- Arco 与 Naive UI 主色一致，VXE 明暗标记随主题同步。
- IBM、Airbnb、Linear、Nintendo 2001 等代表主题呈现出不同的边框、圆角、密度和层级特征。
- Studio 外壳背景在浅色、深色和复古主题下保持不变。
- Arco Modal 挂载在 iframe 内，没有污染外壳 Portal。
- 1024px 下主题目录独立滚动；390px 下页面无横向溢出或工具栏重叠。
- 普通切换保持同一个 iframe，不再因查询参数变化整页重载。
- 阻断目标 Arco CSS 后，错误条正常出现，旧的 Apple 主题保持完整；解除阻断后可直接重试成功。

本机 Vite 开发服务器 warm-cache 测量中，Warp 主题的 manifest、Naive overrides 和 3 个 stylesheet 共 5 个请求在约 11ms 内完成。该值只代表本机热缓存资源阶段，不作为公网 CDN 指标。

## 6. 已知事项

- npm audit 当前仍有 1 个 moderate 和 3 个 high 报告，未使用 `npm audit fix --force` 做破坏性升级。
- 专有字体、Logo 和品牌资产没有复制，Recipe 只记录安全字体回退。
- 第一阶段产物使用稳定目录名；第三阶段发布 CDN 时再增加内容哈希文件名和正式版本策略。
