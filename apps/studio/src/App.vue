<script setup lang="ts">
import {
  IconApps,
  IconDesktop,
  IconFilter,
  IconMobile,
  IconRefresh,
  IconSearch,
  IconSwap,
} from '@arco-design/web-vue/es/icon';
import { computed, ref, watch } from 'vue';

import {
  getThemeRecipe,
  themeCatalog,
  type ThemeArchetypeId,
  type ThemeCatalogItem,
  type ThemeRecipe,
} from '@jishuya-ui/theme-kit';

import ThemePreviewFrame from './components/ThemePreviewFrame.vue';

type SourceFilter = 'all' | 'clip' | 'inspired';
type AppearanceFilter = 'all' | 'light' | 'dark';
type ArchetypeFilter = 'all' | ThemeArchetypeId;
type PreviewViewport = 'desktop' | 'tablet' | 'mobile';
type PreviewMode = 'single' | 'compare';
type SelectionTarget = 'primary' | 'secondary';

const SOURCE_FILTERS: Array<{ id: SourceFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'clip', label: 'Clip' },
  { id: 'inspired', label: 'Inspired' },
];

const ARCHETYPE_OPTIONS: Array<{ id: ArchetypeFilter; label: string }> = [
  { id: 'all', label: '全部母版' },
  { id: 'neutral', label: '中性' },
  { id: 'soft', label: '柔和' },
  { id: 'enterprise', label: '企业' },
  { id: 'terminal', label: '终端' },
  { id: 'immersive', label: '沉浸' },
  { id: 'precision', label: '精密' },
  { id: 'retro', label: '复古' },
];

const VIEWPORTS: Array<{
  id: PreviewViewport;
  label: string;
  width: number;
  icon: typeof IconDesktop;
}> = [
  { id: 'desktop', label: '桌面', width: 1440, icon: IconDesktop },
  { id: 'tablet', label: '平板', width: 1024, icon: IconApps },
  { id: 'mobile', label: '手机', width: 390, icon: IconMobile },
];

const searchQuery = ref('');
const sourceFilter = ref<SourceFilter>('all');
const appearanceFilter = ref<AppearanceFilter>('all');
const archetypeFilter = ref<ArchetypeFilter>('all');
const primaryThemeId = ref(readThemeId('theme', 'jishuya-theme-studio.active', 'light'));
const secondaryThemeId = ref(
  readThemeId('compare', 'jishuya-theme-studio.compare', 'inspired-linear'),
);
const previewMode = ref<PreviewMode>(readInitialPreviewMode());
const selectionTarget = ref<SelectionTarget>('primary');
const previewViewport = ref<PreviewViewport>('desktop');
const primaryFrame = ref<InstanceType<typeof ThemePreviewFrame>>();
const secondaryFrame = ref<InstanceType<typeof ThemePreviewFrame>>();

const filteredThemes = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase();
  return themeCatalog.filter((theme) => {
    const matchesSource = sourceFilter.value === 'all' || theme.source === sourceFilter.value;
    const matchesAppearance =
      appearanceFilter.value === 'all' || theme.appearance === appearanceFilter.value;
    const matchesArchetype =
      archetypeFilter.value === 'all' || theme.archetype === archetypeFilter.value;
    const matchesQuery =
      !query ||
      [theme.name, theme.shortName, theme.description, theme.id, theme.archetype].some((value) =>
        value.toLocaleLowerCase().includes(query),
      );
    return matchesSource && matchesAppearance && matchesArchetype && matchesQuery;
  });
});

const primaryTheme = computed(() => findCatalogTheme(primaryThemeId.value));
const secondaryTheme = computed(() => findCatalogTheme(secondaryThemeId.value));
const currentViewport = computed(
  () => VIEWPORTS.find((viewport) => viewport.id === previewViewport.value) ?? VIEWPORTS[0],
);
const differenceSummary = computed(() => {
  const primary = getThemeRecipe(primaryThemeId.value);
  const secondary = getThemeRecipe(secondaryThemeId.value);
  if (!primary || !secondary) return [];
  return [
    { label: '颜色', count: countObjectDifferences(primary.colors, secondary.colors) },
    { label: '排版', count: countObjectDifferences(primary.typography, secondary.typography) },
    { label: '形状', count: countObjectDifferences(primary.shape, secondary.shape) },
    { label: '密度', count: countObjectDifferences(primary.density, secondary.density) },
    { label: '层级', count: countObjectDifferences(primary.elevation, secondary.elevation) },
    { label: '组件', count: countObjectDifferences(primary.components, secondary.components) },
    {
      label: '元数据',
      count: Number(primary.appearance !== secondary.appearance) +
        Number(primary.archetype !== secondary.archetype),
    },
  ].filter((item) => item.count > 0);
});

function readThemeId(parameter: string, storageKey: string, fallback: string): string {
  const params = new URLSearchParams(window.location.search);
  const candidate = params.get(parameter) ?? window.localStorage.getItem(storageKey);
  return themeCatalog.some((theme) => theme.id === candidate) ? candidate! : fallback;
}

function readInitialPreviewMode(): PreviewMode {
  const params = new URLSearchParams(window.location.search);
  return params.has('compare') || window.localStorage.getItem('jishuya-theme-studio.mode') === 'compare'
    ? 'compare'
    : 'single';
}

function findCatalogTheme(themeId: string): ThemeCatalogItem {
  return themeCatalog.find((theme) => theme.id === themeId) ?? themeCatalog[0]!;
}

function countObjectDifferences(
  primary: ThemeRecipe[keyof Pick<ThemeRecipe, 'colors' | 'typography' | 'shape' | 'density' | 'elevation' | 'components'>],
  secondary: ThemeRecipe[keyof Pick<ThemeRecipe, 'colors' | 'typography' | 'shape' | 'density' | 'elevation' | 'components'>],
): number {
  const primaryValues = primary as unknown as Record<string, unknown>;
  const secondaryValues = secondary as unknown as Record<string, unknown>;
  const keys = new Set([...Object.keys(primaryValues), ...Object.keys(secondaryValues)]);
  return [...keys].filter((key) => primaryValues[key] !== secondaryValues[key]).length;
}

/** 将目录选择应用到当前 A/B 目标。 */
function selectTheme(theme: ThemeCatalogItem): void {
  if (previewMode.value === 'compare' && selectionTarget.value === 'secondary') {
    secondaryThemeId.value = theme.id;
    return;
  }
  primaryThemeId.value = theme.id;
}

function setPreviewMode(mode: PreviewMode): void {
  previewMode.value = mode;
  if (mode === 'single') selectionTarget.value = 'primary';
}

function swapThemes(): void {
  const primaryId = primaryThemeId.value;
  primaryThemeId.value = secondaryThemeId.value;
  secondaryThemeId.value = primaryId;
}

function reloadPreviews(): void {
  void primaryFrame.value?.reload();
  if (previewMode.value === 'compare') void secondaryFrame.value?.reload();
}

watch(
  [primaryThemeId, secondaryThemeId, previewMode],
  ([primaryId, secondaryId, mode]) => {
    const url = new URL(window.location.href);
    url.searchParams.set('theme', primaryId);
    if (mode === 'compare') url.searchParams.set('compare', secondaryId);
    else url.searchParams.delete('compare');
    window.history.replaceState(null, '', url);
    window.localStorage.setItem('jishuya-theme-studio.active', primaryId);
    window.localStorage.setItem('jishuya-theme-studio.compare', secondaryId);
    window.localStorage.setItem('jishuya-theme-studio.mode', mode);
  },
  { immediate: true },
);
</script>

<template>
  <main class="studio-shell">
    <aside class="theme-sidebar" aria-label="主题目录">
      <header class="sidebar-header">
        <div>
          <h1>Theme Studio</h1>
          <p>Arco · Naive UI · VXETable</p>
        </div>
        <span class="theme-count">{{ themeCatalog.length }}</span>
      </header>

      <label class="search-field">
        <IconSearch aria-hidden="true" />
        <input v-model="searchQuery" type="search" placeholder="搜索主题" />
      </label>

      <div class="source-filter" aria-label="主题来源">
        <button
          v-for="filter in SOURCE_FILTERS"
          :key="filter.id"
          type="button"
          :class="{ active: sourceFilter === filter.id }"
          @click="sourceFilter = filter.id"
        >
          {{ filter.label }}
        </button>
      </div>

      <div class="advanced-filters">
        <IconFilter aria-hidden="true" />
        <select v-model="appearanceFilter" aria-label="按明暗筛选">
          <option value="all">
            全部明暗
          </option>
          <option value="light">
            浅色
          </option>
          <option value="dark">
            深色
          </option>
        </select>
        <select v-model="archetypeFilter" aria-label="按母版筛选">
          <option v-for="option in ARCHETYPE_OPTIONS" :key="option.id" :value="option.id">
            {{ option.label }}
          </option>
        </select>
      </div>

      <div v-if="previewMode === 'compare'" class="selection-target" aria-label="目录选择目标">
        <button
          type="button"
          :class="{ active: selectionTarget === 'primary' }"
          @click="selectionTarget = 'primary'"
        >
          <span>A</span>{{ primaryTheme.shortName }}
        </button>
        <button
          type="button"
          :class="{ active: selectionTarget === 'secondary' }"
          @click="selectionTarget = 'secondary'"
        >
          <span>B</span>{{ secondaryTheme.shortName }}
        </button>
      </div>

      <nav class="theme-list" aria-label="可用主题">
        <button
          v-for="theme in filteredThemes"
          :key="theme.id"
          type="button"
          class="theme-option"
          :class="{
            active: theme.id === primaryThemeId ||
              (previewMode === 'compare' && theme.id === secondaryThemeId),
          }"
          @click="selectTheme(theme)"
        >
          <span class="theme-option-copy">
            <strong>{{ theme.shortName }}</strong>
            <small>{{ theme.appearance === 'dark' ? '深色' : '浅色' }} · {{ theme.archetype }}</small>
          </span>
          <span class="theme-option-tail">
            <span v-if="theme.id === primaryThemeId" class="selection-mark">A</span>
            <span
              v-if="previewMode === 'compare' && theme.id === secondaryThemeId"
              class="selection-mark secondary"
            >B</span>
            <span class="theme-swatches" aria-hidden="true">
              <i
                v-for="swatch in theme.swatches"
                :key="swatch"
                :style="{ backgroundColor: swatch }"
              ></i>
            </span>
          </span>
        </button>
        <p v-if="filteredThemes.length === 0" class="empty-result">
          没有匹配的主题
        </p>
      </nav>
    </aside>

    <section class="studio-workspace">
      <header class="workspace-toolbar">
        <div class="theme-summary">
          <div class="summary-title-row">
            <h2>{{ primaryTheme.name }}</h2>
            <span v-if="previewMode === 'compare'" class="comparison-title">
              / {{ secondaryTheme.shortName }}
            </span>
            <span class="source-tag">{{ primaryTheme.source === 'clip' ? 'Clip' : 'Inspired' }}</span>
          </div>
          <p>{{ primaryTheme.description }}</p>
        </div>

        <div class="toolbar-actions">
          <div class="mode-control" aria-label="预览模式">
            <button
              type="button"
              :class="{ active: previewMode === 'single' }"
              @click="setPreviewMode('single')"
            >
              单览
            </button>
            <button
              type="button"
              :class="{ active: previewMode === 'compare' }"
              @click="setPreviewMode('compare')"
            >
              <IconSwap aria-hidden="true" />对比
            </button>
          </div>
          <button
            v-if="previewMode === 'compare'"
            class="icon-button"
            type="button"
            title="交换对比主题"
            aria-label="交换对比主题"
            @click="swapThemes"
          >
            <IconSwap aria-hidden="true" />
          </button>
          <div class="viewport-control" aria-label="预览宽度">
            <button
              v-for="viewport in VIEWPORTS"
              :key="viewport.id"
              type="button"
              :class="{ active: previewViewport === viewport.id }"
              :aria-label="`${viewport.label} ${viewport.width}px`"
              :title="`${viewport.label} ${viewport.width}px`"
              @click="previewViewport = viewport.id"
            >
              <component :is="viewport.icon" aria-hidden="true" />
            </button>
          </div>
          <button
            class="icon-button"
            type="button"
            title="重新加载预览"
            aria-label="重新加载预览"
            @click="reloadPreviews"
          >
            <IconRefresh aria-hidden="true" />
          </button>
        </div>

        <div v-if="previewMode === 'compare'" class="difference-summary" aria-label="变量差异摘要">
          <span v-if="differenceSummary.length === 0">无变量差异</span>
          <span v-for="item in differenceSummary" :key="item.label">
            {{ item.label }} <strong>{{ item.count }}</strong>
          </span>
        </div>
      </header>

      <div class="preview-stage" :class="`viewport-${previewViewport}`">
        <div class="preview-grid" :class="previewMode">
          <section class="preview-pane">
            <header class="pane-heading">
              <span>A</span>
              <strong>{{ primaryTheme.shortName }}</strong>
              <small>{{ primaryTheme.appearance === 'dark' ? '深色' : '浅色' }} · {{ primaryTheme.archetype }}</small>
            </header>
            <ThemePreviewFrame
              ref="primaryFrame"
              :theme-id="primaryThemeId"
              :title="`A 主题预览：${primaryTheme.name}`"
              :viewport-width="currentViewport.width"
            />
          </section>

          <section v-if="previewMode === 'compare'" class="preview-pane">
            <header class="pane-heading secondary">
              <span>B</span>
              <strong>{{ secondaryTheme.shortName }}</strong>
              <small>{{ secondaryTheme.appearance === 'dark' ? '深色' : '浅色' }} · {{ secondaryTheme.archetype }}</small>
            </header>
            <ThemePreviewFrame
              ref="secondaryFrame"
              :theme-id="secondaryThemeId"
              :title="`B 主题预览：${secondaryTheme.name}`"
              :viewport-width="currentViewport.width"
            />
          </section>
        </div>
      </div>
    </section>
  </main>
</template>
