# 第二阶段报告

> 本文保留第二阶段的验收数据。0.2.0 的主题范围和验证命令见[版本说明](../README.md)，业务项目可参考[接入指南](USING-THEMES.md)。

## 1. 完成范围

- 将 `awesome-design-md` 全部 74 套主题资料归一化到仓库内。
- 保留 Clip 8 套主题并扩展正式目录到 82 套。
- 保留首批 10 套人工精调 Inspired Recipe，新增其余 64 套 Recipe。
- 为 82 套主题生成 Arco、Naive UI、VXETable 和项目语义产物。
- 增加统一文字对比度修正、主题差异报告和母版影响报告。
- Theme Studio 增加双 iframe A/B 对比、组合筛选和差异摘要。
- Clip 增加默认关闭、失败可回退的 Theme Kit 试点路径。

第二阶段没有删除 Clip 旧主题实现，也没有接入 XianYuAssistant。

## 2. 源数据与主题目录

`sources/source-manifest.json` 当前包含 82 条来源记录。每条记录保存稳定主题 ID、来源类型、相对路径、SHA-256、归一化文件和导入时间。解析器覆盖合法 YAML、非标准 frontmatter 和纯 Markdown，正式构建不依赖 `D:\XT\zm\project2\awesome-design-md`。

正式导出使用：

- `allThemes`：82 套完整 Recipe。
- `themeCatalog`：Studio 和业务项目使用的轻量目录。
- `phaseOneThemes` 等旧名称：仅作为向后兼容别名保留。

主题母版分布：

| 母版 | 主题数 |
|---|---:|
| `soft` | 20 |
| `precision` | 19 |
| `enterprise` | 15 |
| `immersive` | 8 |
| `terminal` | 8 |
| `retro` | 7 |
| `neutral` | 5 |

## 3. 构建、体积与缓存

82 套全量首次生成约 32.5 秒，产物命中缓存后的全量生成约 3.2 秒。最近一次体积报告包含 82/82 缓存命中：

| 指标 | 最小 | 平均 | 最大 |
|---|---:|---:|---:|
| 单主题原始体积 | 489,444 B | 490,314 B | 490,807 B |
| 单主题 gzip 体积 | 58,651 B | 59,118 B | 59,437 B |

全部主题低于单次切换 150KB gzip 门槛。主题包根入口约 28.24KB gzip，运行时子入口约 1.46KB gzip；完整 Arco CSS 没有进入主应用 JS，仍按主题 ID 独立加载。

`generated/theme-diff-report.json` 记录每套 Recipe 相对母版改变的排版、形状、密度、层级和组件键，并列出每个母版影响的所有主题。共享母版修改因此可以在评审前得到明确影响范围。

## 4. 自动校验

第二阶段聚合命令为：

```powershell
npm run check:phase-two
```

它依次执行 Lint、类型检查、Recipe 校验、82 套产物生成、主题包构建、Studio 构建、生成产物校验和 Clip 兼容检查。

主题校验覆盖：

- 82 个唯一 ID、74/8 来源数量和来源 manifest 完整性。
- Theme Recipe Schema、颜色格式和安全范围。
- 主要、次要、弱化和按钮文字 4.5:1 对比度。
- 每套主题规定的 7 类产物与 manifest。
- Arco 与 Naive 变量输出完整性。
- VXETable 颜色白名单，禁止尺寸、圆角、间距、边框宽度和阴影变量。

## 5. Studio 验收

浏览器已在 1440px、1024px 和 390px 视口验证：

- 单主题与双主题模式可切换，A/B 主题可以选择、交换和重新加载。
- 搜索、来源、明暗和母版筛选可以组合使用。
- 双主题 Recipe 差异摘要会按颜色、排版、形状、密度、层级和组件分组。
- 390px 下两个预览纵向排列，页面没有横向溢出。
- 预览使用真实生成资源，Studio 中性外壳不受主题变量影响。
- 暗色、企业、Inspired 组合筛选返回 BMW M、Bugatti、Ferrari、HashiCorp、Lamborghini 和 SpaceX。

Studio 开发地址为 `http://127.0.0.1:5180/`。

## 6. Clip 试点结果

Clip 增加本地主题包依赖和两个环境变量：

- `VITE_CLIP_THEME_KIT_ENABLED`：默认关闭，只有字符串 `true` 才开启。
- `VITE_CLIP_THEME_KIT_ASSET_BASE_URL`：主题资源根地址。

浏览器验证结果：

- 开关关闭时没有生成主题 link 和 `data-jishuya-theme`，旧主题路径保持不变。
- 开关开启时三份 CSS 与 Naive overrides 成功加载，Arco、Naive 和 VXE 明暗同步。
- 深色到浅色切换成功，用户偏好和 URL 参数语义不变。
- 资源地址不可用时生成 link 被清理，页面恢复完整旧深色主题并输出回退警告。

Clip 的 378 个单元测试、29 个组件测试、类型检查、Lint 和生产 Vite 构建已通过。Clip 工作区同时存在与本主题任务无关的原生预览修改，本阶段没有清理或改写这些文件。

## 7. 第三阶段范围（仍只维护 Theme Kit）

第三阶段已经开始，当前实现进度和验收结果见 [PHASE-THREE-REPORT.md](PHASE-THREE-REPORT.md)。Clip、XianYuAssistant 和其他业务项目不会因为第三阶段自动发生任何代码变化。

Clip 安装依赖时报告 16 个已存在的审计问题：2 个 low、2 个 moderate、10 个 high、2 个 critical。本阶段没有执行强制升级或 `npm audit fix --force`，避免把依赖迁移扩大到主题工作之外。
