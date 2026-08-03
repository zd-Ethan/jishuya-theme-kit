<script setup lang="ts">
import { Message } from '@arco-design/web-vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NConfigProvider,
  NInput,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  darkTheme,
  type GlobalThemeOverrides,
} from 'naive-ui';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

import { getThemeRecipe } from '@jishuya/theme-kit';
import { ThemeRuntime } from '@jishuya/theme-kit/runtime';

interface ApplyThemeMessage {
  type: 'theme:apply';
  themeId: string;
}

const themeId = ref('');
const naiveOverrides = ref<GlobalThemeOverrides>({});
const appearance = ref<'light' | 'dark'>('light');
const isLoading = ref(true);
const selectedValue = ref('medium');
const inputValue = ref('主题变量预览');
const checkboxValue = ref(true);
const switchValue = ref(true);
const modalVisible = ref(false);
let applyRequestId = 0;

const themeRecipe = computed(() => getThemeRecipe(themeId.value));
const naiveTheme = computed(() => (appearance.value === 'dark' ? darkTheme : null));
const tableData = [
  { id: 1001, name: '主题目录同步', owner: 'Theme Kit', status: '已通过' },
  { id: 1002, name: '组件变量覆盖', owner: 'Adapters', status: '检查中' },
  { id: 1003, name: '按需资源加载', owner: 'Runtime', status: '已通过' },
  { id: 1004, name: '视觉回归快照', owner: 'Studio', status: '待确认' },
];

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

function showMessage(): void {
  Message.success('状态反馈使用当前 Arco 主题');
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

      <section class="preview-section arco-section">
        <header class="section-heading">
          <div>
            <span class="library-index">A</span>
            <div><h2>Arco Design Vue</h2><p>完整 Less 编译主题</p></div>
          </div>
          <span class="version-label">2.58.x</span>
        </header>

        <div class="component-row">
          <div class="component-group">
            <h3>按钮与状态</h3>
            <a-space wrap>
              <a-button type="primary">
                主要操作
              </a-button>
              <a-button>次要操作</a-button>
              <a-button type="outline">
                描边按钮
              </a-button>
              <a-button status="danger">
                危险操作
              </a-button>
              <a-button loading>
                加载中
              </a-button>
              <a-button disabled>
                已禁用
              </a-button>
            </a-space>
          </div>
          <div class="component-group">
            <h3>输入与选择</h3>
            <div class="control-line">
              <a-input v-model="inputValue" allow-clear />
              <a-select v-model="selectedValue">
                <a-option value="compact">
                  紧凑
                </a-option>
                <a-option value="medium">
                  标准
                </a-option>
                <a-option value="relaxed">
                  宽松
                </a-option>
              </a-select>
              <a-checkbox v-model="checkboxValue">
                自动校验
              </a-checkbox>
              <a-switch v-model="switchValue" />
            </div>
          </div>
        </div>

        <a-tabs default-active-key="components">
          <a-tab-pane key="components" title="组件">
            <div class="arco-demo-grid">
              <a-card title="主题构建" :bordered="true">
                Recipe 经过三个适配器生成可独立加载的资源。
              </a-card>
              <div class="feedback-stack">
                <a-alert type="success">
                  变量覆盖检查通过
                </a-alert>
                <a-alert type="warning">
                  依赖升级时需要重新提取目录
                </a-alert>
                <a-space>
                  <a-button @click="showMessage">
                    显示消息
                  </a-button>
                  <a-button @click="modalVisible = true">
                    打开弹窗
                  </a-button>
                </a-space>
              </div>
            </div>
          </a-tab-pane>
          <a-tab-pane key="tokens" title="变量">
            语义变量、官方变量与审计报告保持同源。
          </a-tab-pane>
        </a-tabs>
        <a-modal v-model:visible="modalVisible" title="Arco 主题弹窗" :width="420">
          弹窗与其挂载节点都位于预览 iframe 内。
        </a-modal>
      </section>

      <section class="preview-section naive-section">
        <header class="section-heading">
          <div>
            <span class="library-index">N</span>
            <div><h2>Naive UI</h2><p>GlobalThemeOverrides</p></div>
          </div>
          <span class="version-label">2.44.x</span>
        </header>

        <NSpace vertical :size="18">
          <NSpace wrap>
            <NButton type="primary">
              主要操作
            </NButton>
            <NButton>次要操作</NButton>
            <NButton type="error">
              危险操作
            </NButton>
            <NButton loading>
              加载中
            </NButton>
            <NButton disabled>
              已禁用
            </NButton>
          </NSpace>
          <div class="control-line naive-controls">
            <NInput v-model:value="inputValue" clearable />
            <NSelect
              v-model:value="selectedValue"
              :options="[
                { label: '紧凑', value: 'compact' },
                { label: '标准', value: 'medium' },
                { label: '宽松', value: 'relaxed' },
              ]"
            />
            <NCheckbox v-model:checked="checkboxValue">
              自动校验
            </NCheckbox>
            <NSwitch v-model:value="switchValue" />
          </div>
          <NTabs type="segment" animated>
            <NTabPane name="coverage" tab="覆盖范围">
              <div class="naive-demo-grid">
                <NCard title="公共变量" size="small">
                  颜色、排版、圆角、密度与阴影。
                </NCard>
                <NAlert type="info">
                  组件覆盖报告随主题构建产出。
                </NAlert>
              </div>
            </NTabPane>
            <NTabPane name="audit" tab="审计">
              运行时对象与 JSON 报告分开输出。
            </NTabPane>
          </NTabs>
        </NSpace>
      </section>

      <section class="preview-section vxe-section">
        <header class="section-heading">
          <div>
            <span class="library-index">V</span>
            <div><h2>VXETable</h2><p>仅覆盖颜色变量</p></div>
          </div>
          <span class="version-label">4.19.x</span>
        </header>

        <vxe-table :data="tableData" stripe border height="268" show-overflow>
          <vxe-column field="id" title="编号" width="110"></vxe-column>
          <vxe-column field="name" title="检查项" min-width="210"></vxe-column>
          <vxe-column field="owner" title="负责模块" min-width="150"></vxe-column>
          <vxe-column field="status" title="状态" width="120"></vxe-column>
        </vxe-table>
      </section>
    </main>
  </NConfigProvider>
</template>
