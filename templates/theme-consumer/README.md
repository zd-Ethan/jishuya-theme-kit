# Vue 主题选择器

这个下拉框会列出已同步的主题，记住用户的选择，并在下次打开页面时恢复。示例适用于在浏览器中运行的 Vue 3 应用。

## 准备文件

1. 根据项目使用的组件库[安装一个主题包](../../docs/USING-THEMES.md#选择一个包)。
2. 将 [theme-kit.config.ts](theme-kit.config.ts) 放到项目根目录，将 [运行时示例](theme-runtime.example.ts.txt) 保存为 `src/theme-runtime.ts`。
3. 两个文件默认使用 Arco。使用其他包时，将两处 `@jishuya-ui/theme-arco` 换成已安装的包名，保留 `/config` 和 `/runtime` 后缀。
4. 在项目根目录运行 `npx jishuya-theme-kit sync`。默认提供全部主题，想先试两套可把配置改为 `themes: ['light', 'dark']` 后重新同步。

## 添加选择器

将以下代码保存为 `src/ThemePicker.vue`。

```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { applyProjectTheme, initializeProjectThemes, themeRuntime } from './theme-runtime';

const themes = ref<{ id: string; name: string }[]>([]);
const selected = ref('');
const message = ref('');

onMounted(async () => {
  try {
    themes.value = await initializeProjectThemes();
    selected.value = themeRuntime.activeThemeId ?? '';
  } catch {
    message.value = '主题列表加载失败，请刷新重试。';
  }
});

/** 切换失败时，让下拉框继续显示当前生效的主题。 */
async function changeTheme() {
  const requested = selected.value;
  await applyProjectTheme(requested);
  if (selected.value !== requested) return;
  selected.value = themeRuntime.activeThemeId ?? '';
  message.value = selected.value === requested ? '' : '主题切换失败，请重试。';
}
</script>

<template>
  <label>
    主题
    <select v-model="selected" :disabled="!themes.length" @change="changeTheme">
      <option disabled value="">请选择主题</option>
      <option v-for="item in themes" :key="item.id" :value="item.id">{{ item.name }}</option>
    </select>
  </label>
  <span role="status">{{ message }}</span>
</template>
```

在 `src/App.vue` 的 `<script setup>` 中加入 `import ThemePicker from './ThemePicker.vue'`，在模板中放入 `<ThemePicker />`。选择器会在挂载时应用主题，无需再调用首页示例中的初始化代码。

- **Naive UI** 项目还需[连接 NConfigProvider](../../docs/USING-THEMES.md#naive-ui)。选择器和页面共用 `src/theme-runtime.ts` 中的实例。
- **VXE** 项目请保留已引入的组件基础样式。

切换一次主题后刷新页面，确认下拉框仍显示上次的选择。如果移除了已保存的主题，页面会改用列表中的第一套。
