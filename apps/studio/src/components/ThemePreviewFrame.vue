<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

interface PreviewMessage {
  type: 'theme:ready' | 'theme:applied' | 'theme:failed';
  themeId?: string;
  message?: string;
}

const props = defineProps<{
  themeId: string;
  title: string;
  viewportWidth: number;
}>();

const previewFrame = ref<HTMLIFrameElement>();
const frameInitialThemeId = ref(props.themeId);
const frameKey = ref(0);
const activeThemeId = ref('');
const isLoading = ref(true);
const errorMessage = ref('');

/** 向当前 iframe 请求原子切换主题。 */
function applyTheme(themeId: string): void {
  if (themeId === activeThemeId.value && !isLoading.value && !errorMessage.value) return;
  isLoading.value = true;
  errorMessage.value = '';
  previewFrame.value?.contentWindow?.postMessage({ type: 'theme:apply', themeId }, '*');
}

/** 重新创建 iframe，验证首次加载和资源回退路径。 */
async function reload(): Promise<void> {
  isLoading.value = true;
  errorMessage.value = '';
  activeThemeId.value = '';
  frameInitialThemeId.value = props.themeId;
  frameKey.value += 1;
  await nextTick();
}

function handlePreviewMessage(event: MessageEvent<PreviewMessage>): void {
  if (event.source !== previewFrame.value?.contentWindow) return;
  const message = event.data;
  if (!message || !message.type.startsWith('theme:')) return;

  if (message.type === 'theme:ready') {
    applyTheme(props.themeId);
    return;
  }
  if (message.themeId !== props.themeId) return;
  if (message.type === 'theme:applied' && message.themeId) {
    activeThemeId.value = message.themeId;
    isLoading.value = false;
    return;
  }
  if (message.type === 'theme:failed') {
    isLoading.value = false;
    errorMessage.value = message.message ?? '主题加载失败，已保留上一主题。';
  }
}

watch(() => props.themeId, applyTheme);
onMounted(() => window.addEventListener('message', handlePreviewMessage));
onBeforeUnmount(() => window.removeEventListener('message', handlePreviewMessage));

defineExpose({ reload });
</script>

<template>
  <div
    class="theme-preview-frame"
    :style="{ maxWidth: `${viewportWidth}px` }"
    :aria-busy="isLoading"
  >
    <div v-if="isLoading" class="frame-progress" aria-label="主题加载中"></div>
    <div v-if="errorMessage" class="frame-error" role="alert">
      {{ errorMessage }}
    </div>
    <iframe
      :key="frameKey"
      ref="previewFrame"
      :title="title"
      :src="`/preview.html?theme=${encodeURIComponent(frameInitialThemeId)}`"
    ></iframe>
  </div>
</template>
