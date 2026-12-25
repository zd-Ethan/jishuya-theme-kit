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
import { computed, nextTick, ref, watch } from 'vue';

import {
  getThemeCategories,
  getThemeCategoryLabel,
  getThemeRecipe,
  THEME_CATEGORIES,
  themeCatalog,
  type ThemeCategoryId,
  type ThemeArchetypeId,
  type ThemeCatalogItem,
  type ThemeRecipe,
} from '@jishuya-ui/theme-kit';

import ThemePreviewFrame from './components/ThemePreviewFrame.vue';

type SourceFilter = 'all' | 'clip' | 'inspired' | 'stringers';
type ArchetypeFilter = 'all' | ThemeArchetypeId;
type PreviewViewport = 'desktop' | 'tablet' | 'mobile';
type PreviewMode = 'single' | 'compare';
type SelectionTarget = 'primary' | 'secondary';

const SOURCE_FILTERS: Array<{ id: SourceFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'clip', label: 'Clip' },
  { id: 'inspired', label: 'Inspired' },
  { id: 'stringers', label: 'Stringers' },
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

// 根据完整目录判断重名，避免筛选或分批加载改变选项名称。
const THEMES_BY_SHORT_NAME = new Map<string, ThemeCatalogItem[]>();
for (const theme of themeCatalog) {
  const group = THEMES_BY_SHORT_NAME.get(theme.shortName) ?? [];
  group.push(theme);
  THEMES_BY_SHORT_NAME.set(theme.shortName, group);
}

const THEME_OPTIONS = themeCatalog.map((theme) => {
  const group = THEMES_BY_SHORT_NAME.get(theme.shortName)!;
  const sourceLabel = SOURCE_FILTERS.find((filter) => filter.id === theme.source)!.label;
  const appearanceLabel = theme.appearance === 'dark' ? '深色' : '浅色';
  const displayName = group.some((item) => item.source !== theme.source)
    ? sourceLabel + ' ' + theme.shortName : theme.shortName;
  // 目录和预览已有明暗标注，紧凑的对比按钮需要单独区分同一来源的明暗版本。
  const selectionName = group.some((item) => item.source === theme.source && item.id !== theme.id)
    ? appearanceLabel + ' · ' + displayName : displayName;
  return {
    ...theme,
    sourceLabel,
    appearanceLabel,
    displayName,
    selectionName,
    categories: getThemeCategories(theme.appearance, theme.tags),
    tagLabels: theme.tags.map(getThemeCategoryLabel).join(' · '),
    searchText: [theme.name, theme.shortName, displayName, theme.description, theme.id, theme.archetype]
      .join('\n').toLowerCase(),
  };
});

const THEME_BATCH_SIZE = 40;
const themeList = ref<HTMLElement>();
const visibleCount = ref(THEME_BATCH_SIZE);
const searchQuery = ref('');
const sourceFilter = ref<SourceFilter>('all');
const selectedCategories = ref<ThemeCategoryId[]>([]);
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
  const query = searchQuery.value.trim().toLowerCase();
  const categories = selectedCategories.value;
  return THEME_OPTIONS.filter((theme) =>
    (sourceFilter.value === 'all' || theme.source === sourceFilter.value) &&
    (archetypeFilter.value === 'all' || theme.archetype === archetypeFilter.value) &&
    (!query || theme.searchText.includes(query)) &&
    (!categories.length || categories.some((category) => theme.categories.includes(category))),
  );
});

const visibleThemes = computed(() => filteredThemes.value.slice(0, visibleCount.value));

// 筛选从首项开始，选择主题时保留目录位置。
watch(filteredThemes, () => {
  visibleCount.value = THEME_BATCH_SIZE;
  themeList.value?.scrollTo(0, 0);
});

/** 纵向或横向滚动接近末尾时追加一批，Tab 导航也会触发滚动。 */
function extendThemeList(): void {
  const list = themeList.value;
  if (!list || visibleCount.value >= filteredThemes.value.length) return;
  const remaining = Math.max(
    list.scrollHeight - list.clientHeight - list.scrollTop,
    list.scrollWidth - list.clientWidth - list.scrollLeft,
  );
  if (remaining < 480) visibleCount.value += THEME_BATCH_SIZE;
}

/** 允许键盘直接跳到完整目录的末项。 */
async function focusLastTheme(): Promise<void> {
  visibleCount.value = filteredThemes.value.length;
  await nextTick();
  themeList.value?.querySelector<HTMLButtonElement>('.theme-option:last-child')?.focus();
}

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

function findCatalogTheme(themeId: string) {
  return THEME_OPTIONS.find((theme) => theme.id === themeId) ?? THEME_OPTIONS[0]!;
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
  const isSecondary = previewMode.value === 'compare' && selectionTarget.value === 'secondary';
  const targetId = isSecondary ? secondaryThemeId : primaryThemeId;
  if (targetId.value === theme.id) {
    const frame = isSecondary ? secondaryFrame : primaryFrame;
    frame.value?.reapplyTheme();
    return;
  }
  targetId.value = theme.id;
}

/** 切换目录中的多选风格分类。 */
function toggleCategory(category: ThemeCategoryId): void {
  selectedCategories.value = selectedCategories.value.includes(category)
    ? selectedCategories.value.filter((item) => item !== category)
    : [...selectedCategories.value, category];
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
        <span class="theme-count" aria-live="polite">
          {{ filteredThemes.length }}<template v-if="filteredThemes.length !== themeCatalog.length"> / {{ themeCatalog.length }}</template>
        </span>
      </header>

      <label class="search-field">
        <IconSearch aria-hidden="true" />
        <input v-model="searchQuery" type="search" maxlength="100" aria-label="搜索主题" placeholder="搜索主题" />
      </label>

      <div class="source-filter" role="group" aria-label="主题来源">
        <button
          v-for="filter in SOURCE_FILTERS"
          :key="filter.id"
          type="button"
          :class="{ active: sourceFilter === filter.id }"
          :aria-pressed="sourceFilter === filter.id"
          @click="sourceFilter = filter.id"
        >
          {{ filter.label }}
        </button>
      </div>

      <div class="advanced-filters">
        <IconFilter aria-hidden="true" />
        <select v-model="archetypeFilter" aria-label="按母版筛选">
          <option v-for="option in ARCHETYPE_OPTIONS" :key="option.id" :value="option.id">
            {{ option.label }}
          </option>
        </select>
        <button
          type="button"
          class="clear-categories"
          aria-label="清空分类"
          :disabled="!selectedCategories.length"
          @click="selectedCategories = []"
        >
          清空分类<span v-if="selectedCategories.length"> ({{ selectedCategories.length }})</span>
        </button>
      </div>
      <div class="category-filters" role="group" aria-label="按分类筛选">
        <button
          v-for="category in THEME_CATEGORIES"
          :key="category.id"
          type="button"
          :class="{ active: selectedCategories.includes(category.id) }"
          :aria-pressed="selectedCategories.includes(category.id)"
          @click="toggleCategory(category.id)"
        >
          {{ category.label }}
        </button>
      </div>

      <div v-if="previewMode === 'compare'" class="selection-target" role="group" aria-label="目录选择目标">
        <button
          type="button"
          :class="{ active: selectionTarget === 'primary' }"
          :aria-pressed="selectionTarget === 'primary'"
          :title="primaryTheme.name"
          @click="selectionTarget = 'primary'"
        >
          <span>A</span>{{ primaryTheme.selectionName }}
        </button>
        <button
          type="button"
          :class="{ active: selectionTarget === 'secondary' }"
          :aria-pressed="selectionTarget === 'secondary'"
          :title="secondaryTheme.name"
          @click="selectionTarget = 'secondary'"
        >
          <span>B</span>{{ secondaryTheme.selectionName }}
        </button>
      </div>

      <nav
        ref="themeList"
        class="theme-list"
        aria-label="可用主题"
        @scroll.passive="extendThemeList"
        @keydown.end.prevent="focusLastTheme"
      >
        <button
          v-for="theme in visibleThemes"
          :key="theme.id"
          v-memo="[theme.id === primaryThemeId, previewMode === 'compare' && theme.id === secondaryThemeId]"
          type="button"
          class="theme-option"
          :title="theme.tagLabels ? theme.name + ' · ' + theme.tagLabels : theme.name"
          :class="{
            active: theme.id === primaryThemeId ||
              (previewMode === 'compare' && theme.id === secondaryThemeId),
          }"
          @click="selectTheme(theme)"
        >
          <span class="theme-option-copy">
            <strong>{{ theme.displayName }}</strong>
            <small>{{ theme.appearanceLabel }} · {{ theme.archetype }}</small>
            <span v-if="theme.tagLabels" class="theme-tags">{{ theme.tagLabels }}</span>
          </span>
          <span class="theme-option-tail">
            <span v-if="theme.id === primaryThemeId" class="selection-mark">A</span>
            <span
              v-if="previewMode === 'compare' && theme.id === secondaryThemeId"
              class="selection-mark secondary"
            >B</span>
            <span class="theme-swatches" aria-hidden="true">
              <i
                v-for="(swatch, index) in theme.swatches"
                :key="index"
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
              / {{ secondaryTheme.selectionName }}
            </span>
            <span class="source-tag">{{ primaryTheme.sourceLabel }}</span>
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
              <strong>{{ primaryTheme.displayName }}</strong>
              <small>{{ primaryTheme.appearanceLabel }} · {{ primaryTheme.archetype }}</small>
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
              <strong>{{ secondaryTheme.displayName }}</strong>
              <small>{{ secondaryTheme.appearanceLabel }} · {{ secondaryTheme.archetype }}</small>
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
