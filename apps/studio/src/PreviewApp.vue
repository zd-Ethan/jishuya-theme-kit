<script setup lang="ts">
import { NConfigProvider, darkTheme, type GlobalThemeOverrides } from 'naive-ui';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

import { getThemeRecipe } from '@jishuya-ui/theme-kit';
import { ThemeRuntime } from '@jishuya-ui/theme-kit/runtime';

import ArcoPreviewSection from './components/preview/ArcoPreviewSection.vue';
import NaivePreviewSection from './components/preview/NaivePreviewSection.vue';
import VxePreviewSection from './components/preview/VxePreviewSection.vue';

interface ApplyThemeMessage {
  type: 'theme:apply';
  themeId: string;
}

const themeId = ref('');
const naiveOverrides = ref<GlobalThemeOverrides>({});
const appearance = ref<'light' | 'dark'>('light');
const isLoading = ref(true);
let applyRequestId = 0;

const themeRecipe = computed(() => getThemeRecipe(themeId.value));
const naiveTheme = computed(() => (appearance.value === 'dark' ? darkTheme : null));

const runtime = new ThemeRuntime({
  assetBaseUrl: '/generated-themes',
  document,
  onNaiveThemeChange(overrides, nextAppearance) {
    naiveOverrides.value = overrides as GlobalThemeOverrides;
    appearance.value = nextAppearance;
  },
});

/** 切换预览主题并向父工作台报告最终状态。 */
async function applyTheme(nextThemeId: string): Promise<void> {
  const requestId = ++applyRequestId;
  if (!getThemeRecipe(nextThemeId)) {
    isLoading.value = false;
    window.parent.postMessage(
      { type: 'theme:failed', themeId: nextThemeId, message: `未知主题：${nextThemeId}` },
      '*',
    );
    return;
  }
  isLoading.value = true;
  try {
    await runtime.apply(nextThemeId);
    if (requestId !== applyRequestId) return;
    themeId.value = nextThemeId;
    isLoading.value = false;
    window.parent.postMessage({ type: 'theme:applied', themeId: nextThemeId }, '*');
  } catch (error) {
    if (requestId !== applyRequestId) return;
    isLoading.value = false;
    window.parent.postMessage(
      {
        type: 'theme:failed',
        themeId: nextThemeId,
        message: error instanceof Error ? error.message : '主题加载失败，已保留上一主题。',
      },
      '*',
    );
  }
}

function handleMessage(event: MessageEvent<ApplyThemeMessage>): void {
  if (event.source !== window.parent || event.data?.type !== 'theme:apply') return;
  void applyTheme(event.data.themeId);
}

onMounted(() => {
  window.addEventListener('message', handleMessage);
  const initialThemeId = new URLSearchParams(window.location.search).get('theme') ?? 'light';
  if (window.parent === window) {
    void applyTheme(initialThemeId);
  } else {
    window.parent.postMessage({ type: 'theme:ready' }, '*');
  }
});
onBeforeUnmount(() => window.removeEventListener('message', handleMessage));
</script>

<template>
  <NConfigProvider :theme="naiveTheme" :theme-overrides="naiveOverrides">
    <main class="preview-shell" :aria-busy="isLoading">
      <header class="preview-header">
        <div>
          <p class="preview-path">
            theme-kit / {{ themeRecipe?.id ?? 'loading' }}
          </p>
          <h1>{{ themeRecipe?.name ?? '正在加载主题' }}</h1>
          <p>{{ themeRecipe?.description }}</p>
        </div>
        <dl class="theme-facts">
          <div><dt>外观</dt><dd>{{ appearance === 'dark' ? '深色' : '浅色' }}</dd></div>
          <div><dt>母版</dt><dd>{{ themeRecipe?.archetype }}</dd></div>
          <div><dt>来源</dt><dd>{{ themeRecipe?.source }}</dd></div>
        </dl>
      </header>

      <ArcoPreviewSection />
      <NaivePreviewSection />
      <VxePreviewSection />
    </main>
  </NConfigProvider>
</template>
