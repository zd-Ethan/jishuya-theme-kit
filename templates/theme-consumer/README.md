# Theme Kit 消费模板

这个目录是一份 npm 包消费模板，不会自动写入任何业务项目。使用时在目标项目中完成以下步骤：

1. 安装 `@jishuya-ui/theme-kit`。
2. 将 `theme-kit.config.ts` 放到目标项目根目录并选择需要的主题。
3. 执行 `npx jishuya-theme-kit sync`，生成业务项目静态主题目录。
4. 按 `theme-runtime.example.ts.txt` 创建项目自己的运行时封装。
5. 将 `NConfigProvider` 的 `theme-overrides` 绑定到运行时回调；没有 Naive UI 的项目省略该部分。
6. 先保持旧主题实现和回退路径，完成启动、切换、资源失败和快速连续切换验证后再决定是否启用。

推荐资源地址：

```text
/generated-themes/{theme-id}/manifest.json
/generated-themes/{theme-id}/semantic.[hash].css
/generated-themes/{theme-id}/arco.[hash].css
/generated-themes/{theme-id}/naive-overrides.[hash].json
/generated-themes/{theme-id}/vxe-colors.[hash].css
```

同步后的资源文件名带内容哈希，运行时会根据每套主题的 `manifest.json` 读取实际文件名。不要手动改写 manifest 与资源文件的对应关系。
