# Clip 兼容与试点接入

## 1. 试点范围

本文记录 Clip 的 8 套主题试点。0.2.0 的 872 套主题不会自动加入 Clip 的设置页。新项目请参阅 [npm 包接入指南](USING-THEMES.md)。

第二阶段已在 `D:\project\clip` 完成默认关闭的 Theme Kit 试点接入，但没有删除或替换旧主题实现。以下旧文件仍是强制兼容边界：

- `src/assets/base.css`
- `src/assets/component-theme-scales.css`
- `src/lib/naive-theme.ts`
- `src/lib/themes.ts`
- `src/stores/theme.ts` 中的旧主题应用逻辑
- `desktop/shared/window-theme.ts`

已验证的旧 ID 为：`light`、`slate-light`、`naive-light`、`jade-light`、`mint-light`、`dark`、`graphite`、`forest-dark`。

## 2. 功能开关

Clip 使用两个构建环境变量：

| 环境变量 | 默认值 | 用途 |
|---|---|---|
| `VITE_CLIP_THEME_KIT_ENABLED` | 非 `true`，即关闭 | 仅显式设置为 `true` 时启用新运行时 |
| `VITE_CLIP_THEME_KIT_ASSET_BASE_URL` | `/generated-themes` | 生成主题资源根地址 |

本地试用前，先在 Theme Kit 仓库执行 `npm run generate:themes`，然后用 `npm run dev --workspace @jishuya/theme-studio -- --port 5180 --strictPort` 在指定端口运行 Studio。以下命令在 Clip 仓库执行。

```powershell
$env:VITE_CLIP_THEME_KIT_ENABLED='true'
$env:VITE_CLIP_THEME_KIT_ASSET_BASE_URL='http://127.0.0.1:5180/generated-themes'
npm run dev:editor
```

试点曾通过 `@jishuya/theme-kit: file:../jishuya-theme-kit/packages/theme-kit` 本地联调。正式包名为 `@jishuya-ui/theme-kit`。

## 3. 切换与失败回退

开关关闭时，Clip 直接执行现有 `applyResolvedTheme()`，行为与接入前一致。

开关开启时：

1. `ThemeRuntime.apply(themeId)` 预加载语义、Arco、VXE 和 Naive 产物。
2. 全部资源成功后，同步 `data-theme`、VXE 明暗、Electron 窗口主题和 `NConfigProvider`。
3. 加载失败时调用 `ThemeRuntime.reset()` 卸载生成资源并清空 Naive 状态。
4. 随后执行原有 `applyResolvedTheme()`，恢复旧 CSS、旧 Naive overrides 和桌面主题同步。

快速连续切换使用请求序号忽略过期结果，避免较慢的旧请求覆盖用户最后一次选择。

## 4. 用户偏好兼容

Clip 继续使用 `clip-theme-preference` 保存主题 ID，并支持 `?theme={id}` URL 参数。Theme Kit 不改写这两个入口，也不改变 URL 优先于本地存储的初始化规则。

未知 ID 仍通过 Clip 现有 `normalizeThemeId()` 回退到 `light`。Electron 原生窗口默认主题仍是 `light`，8 套主题在编辑器、桌面窗口和 Theme Kit 中的明暗映射一致。

## 5. 自动兼容检查

`npm run validate:clip` 会直接读取 Clip 当前源码并验证：

- 8 个旧主题 ID、顺序、默认回退和深浅映射未改变。
- 旧 CSS、Naive 主题、主题定义、Store 和桌面窗口文件仍存在。
- Theme Kit 本地依赖和两个环境变量声明仍存在。
- 功能开关只有显式等于 `true` 时才开启。
- Store 创建 `ThemeRuntime`，失败时调用旧主题回退，回退前执行 `reset()`。
- 根组件使用 Theme Kit 返回的 Naive overrides 和明暗外观。

这是一条源码契约检查，不能代替浏览器视觉回归。第二阶段浏览器验收已覆盖开关关闭、开启、明暗切换和资源地址不可用四条路径。

## 6. 升级边界

第三阶段只在 Theme Kit 仓库内完成正式包、静态资源、复制模板、视觉基线和依赖变量 diff。Clip 的默认开关、旧 CSS、旧 Naive 主题职责和设置页不会自动改变。

将来如果要把 Clip 从试点升级为正式使用，或要接入 XianYuAssistant，应单独提出项目接入任务，明确开关策略、资源部署位置、回滚窗口和旧实现清理范围。
