# Theme Kit 消费模板

这份模板适用于 `@jishuya-ui/theme-kit` 0.2.0。它把 872 套主题同步到静态目录，浏览器按选择加载单套资源。可在[接入指南](../../docs/USING-THEMES.md)中查看安装方式和分类配置。

1. 将 [theme-kit.config.ts](theme-kit.config.ts) 放到业务项目根目录。默认 `themes: 'all'` 同步全部主题，也可以改为 `themes: ['light', 'dark']`。
2. 执行 `npx jishuya-theme-kit sync`，将 `public/generated-themes/` 随应用部署。升级包或调整配置后重新同步。
3. 把 [运行时示例](theme-runtime.example.ts.txt) 复制为 `src/theme-runtime.ts`。部署到子路径时，让 `ASSET_BASE_URL` 和配置中的 `publicBaseUrl` 指向同一静态目录。
4. 在浏览器端调用 `const themes = await initializeProjectThemes()`。用 `themes` 渲染选项，用 `name` 展示名称，用 `id` 作为值。已保存的 ID 不在目录时使用首项。目录请求失败时由应用捕获错误，保留原有界面。
5. 选中后调用 `await applyProjectTheme(themeId)`。以 `themeRuntime.activeThemeId` 为准展示实际生效的主题。将 `naiveTheme` 和 `naiveOverrides` 分别绑定到 `NConfigProvider` 的 `theme` 和 `theme-overrides`。未使用 Naive UI 时可移除相应导入、状态和回调。

选择器只读取 `catalog.json`。避免从包根入口导入全部配方。`@jishuya-ui/theme-kit/runtime` 会读取所选主题的 `manifest.json`，再并行加载三份 CSS 和 Naive overrides。

```text
/generated-themes/catalog.json
/generated-themes/{theme-id}/manifest.json
/generated-themes/{theme-id}/semantic.[hash].css
/generated-themes/{theme-id}/arco.[hash].css
/generated-themes/{theme-id}/naive-overrides.[hash].json
/generated-themes/{theme-id}/vxe-colors.[hash].css
```

同步后的资源文件名带内容哈希，运行时会根据每套主题的 `manifest.json` 读取实际文件名。不要手动改写 manifest 与资源文件的对应关系。
