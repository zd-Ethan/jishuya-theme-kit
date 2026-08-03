# Theme Kit 消费模板

这个目录只是一份复制模板，不会自动写入任何业务项目。使用时在目标项目中手动完成以下步骤：

1. 从 `public/generated-themes/` 或 `generated/release/themes/` 复制实际需要的主题目录到目标项目静态资源目录。
2. 安装与目标项目版本匹配的 `@jishuya/theme-kit` 运行时包。
3. 按 `theme-runtime.example.ts.txt` 创建项目自己的运行时封装。
4. 将 `NConfigProvider` 的 `theme-overrides` 绑定到运行时回调；没有 Naive UI 的项目省略该部分。
5. 先保持旧主题实现和回退路径，完成启动、切换、资源失败和快速连续切换验证后再决定是否启用。

推荐资源地址：

```text
/themes/{theme-id}/manifest.json
/themes/{theme-id}/semantic.css
/themes/{theme-id}/arco.css
/themes/{theme-id}/naive-overrides.mjs
/themes/{theme-id}/vxe-colors.css
```

`generated/release/themes/` 中的资源文件名带内容哈希，运行时会根据每套主题的 `manifest.json` 读取实际文件名。不要手动改写 manifest 与资源文件的对应关系。
