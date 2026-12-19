# Theme Kit 消费模板

模板默认使用 Arco，运行 `npm install @jishuya-ui/theme-arco@0.4.0` 即可。只用 Naive UI 或 VXE 时，改装 `@jishuya-ui/theme-naive` 或 `@jishuya-ui/theme-vxe`。混用多个库时安装完整版 `@jishuya-ui/theme-kit`。四选一，并将配置和运行时示例中的包名一起换成所选包名。详见[接入指南](../../docs/USING-THEMES.md)。

1. 将 [theme-kit.config.ts](theme-kit.config.ts) 放到业务项目根目录。默认 `themes: 'all'` 同步全部主题，也可以改为 `themes: ['light', 'dark']`。
2. 执行 `npx jishuya-theme-kit sync`，将 `public/generated-themes/` 随应用部署。升级包或调整配置后重新同步。
3. 把 [运行时示例](theme-runtime.example.ts.txt) 复制为 `src/theme-runtime.ts`。部署到子路径时，让 `ASSET_BASE_URL` 和配置中的 `publicBaseUrl` 指向同一静态目录。
4. 在浏览器端调用 `const themes = await initializeProjectThemes()`。用 `themes` 渲染选项，用 `name` 展示名称，用 `id` 作为值。已保存的 ID 不在目录时使用首项。目录请求失败时由应用捕获错误，保留原有界面。
5. 选中后调用 `await applyProjectTheme(themeId)`。以 `themeRuntime.activeThemeId` 为准展示实际生效的主题。

## 组件库配置

Arco 的共享样式与当前主题变量由运行时加载。升级后重新同步资源并与运行时一起部署。VXE 项目保留原有基础样式，主题只覆盖颜色。两者都无需引入 Naive UI。

项目使用 Naive UI 时，在 `src/theme-runtime.ts` 顶部补充以下导入和状态。

```ts
import { computed, shallowRef } from 'vue';
import { darkTheme, type GlobalThemeOverrides } from 'naive-ui';

const isDark = shallowRef(false);
export const naiveOverrides = shallowRef<GlobalThemeOverrides>({});
export const naiveTheme = computed(() => (isDark.value ? darkTheme : null));
```

在已有的 `new ThemeRuntime({ ... })` 配置中，紧跟 `storageKey` 添加回调。

```ts
onNaiveThemeChange(overrides, appearance) {
  naiveOverrides.value = overrides as GlobalThemeOverrides;
  isDark.value = appearance === 'dark';
},
```

在根组件中导入 `naiveTheme` 和 `naiveOverrides`，分别绑定到 `NConfigProvider` 的 `theme` 和 `theme-overrides`。混用多个库时共用同一个运行时。

## 主题请求

选择器读取一次 `catalog.json`。每次切换仅加载所选主题清单和启用的适配器文件。以下为默认 Arco 模板的请求。

```text
/generated-themes/catalog.json
/generated-themes/{theme-id}/manifest.json
/generated-themes/arco-base.[hash].css    # 同一运行时复用
/generated-themes/{theme-id}/arco.[hash].css
```

同步后的资源文件名带内容哈希，运行时会根据每套主题的 `manifest.json` 读取实际文件名。不要手动改写 manifest 与资源文件的对应关系。
