<script setup lang="ts">
import {
  NAlert,
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NCheckbox,
  NDatePicker,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NPagination,
  NPopover,
  NProgress,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSkeleton,
  NSlider,
  NSpace,
  NStep,
  NSteps,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
} from 'naive-ui';
import { ref } from 'vue';

import { themeCatalog } from '@jishuya-ui/theme-kit';

const inputValue = ref('主题变量预览');
const selectedValue = ref('medium');
const numberValue = ref(82);
const dateValue = ref(Date.now());
const checkboxValue = ref(true);
const switchValue = ref(true);
const radioValue = ref('stable');
const sliderValue = ref(68);

const densityOptions = [
  { label: '紧凑', value: 'compact' },
  { label: '标准', value: 'medium' },
  { label: '宽松', value: 'relaxed' },
];
</script>

<template>
  <section class="preview-section naive-section" data-testid="naive-preview-section">
    <header class="section-heading">
      <div>
        <span class="library-index">N</span>
        <div><h2>Naive UI</h2><p>GlobalThemeOverrides</p></div>
      </div>
      <span class="version-label">2.44.x</span>
    </header>

    <div class="sample-block">
      <h3>操作与状态</h3>
      <NSpace wrap>
        <NButton type="primary" data-contrast-check>
          主要操作
        </NButton>
        <NButton>次要操作</NButton>
        <NButton dashed>
          虚线按钮
        </NButton>
        <NButton text>
          文字按钮
        </NButton>
        <NButton type="info" data-contrast-check>
          信息
        </NButton>
        <NButton type="success" data-contrast-check>
          成功
        </NButton>
        <NButton type="warning" data-contrast-check>
          警告
        </NButton>
        <NButton type="error" data-contrast-check>
          危险操作
        </NButton>
        <NButton loading>
          加载中
        </NButton>
        <NButton disabled>
          已禁用
        </NButton>
        <NButton circle aria-label="主题设置">
          设
        </NButton>
      </NSpace>
      <NSpace wrap class="sample-secondary-row">
        <NTag type="primary">
          Primary
        </NTag>
        <NTag type="success">
          Success
        </NTag>
        <NTag type="warning">
          Warning
        </NTag>
        <NTag type="error">
          Error
        </NTag>
        <NBadge :value="8">
          <NButton size="small">
            待处理
          </NButton>
        </NBadge>
      </NSpace>
    </div>

    <div class="sample-block">
      <h3>输入与选择</h3>
      <div class="control-grid">
        <NInput
          v-model:value="inputValue"
          clearable
          placeholder="输入主题名称"
          data-surface-contrast-check
        />
        <NFormItem validation-status="error" feedback="主题 ID 已存在" :show-label="false">
          <NInput value="inspired-linear" status="error" data-surface-contrast-check />
        </NFormItem>
        <NSelect
          v-model:value="selectedValue"
          :options="densityOptions"
          data-surface-contrast-check
        />
        <NInputNumber
          v-model:value="numberValue"
          :min="1"
          :max="999"
          data-surface-contrast-check
        />
        <NDatePicker
          v-model:value="dateValue"
          type="date"
          clearable
          data-surface-contrast-check
        />
        <NInput
          type="password"
          value="theme-preview"
          show-password-on="click"
          data-surface-contrast-check
        />
      </div>
      <div class="choice-grid sample-secondary-row">
        <NCheckbox v-model:checked="checkboxValue">
          自动校验
        </NCheckbox>
        <NRadioGroup v-model:value="radioValue">
          <NRadioButton value="draft">
            草稿
          </NRadioButton>
          <NRadioButton value="stable">
            稳定
          </NRadioButton>
        </NRadioGroup>
        <span class="inline-control"><NSwitch v-model:value="switchValue" />启用缓存</span>
        <NSlider v-model:value="sliderValue" :style="{ width: '180px' }" />
      </div>
    </div>

    <div class="sample-grid sample-block">
      <div>
        <h3>导航与进度</h3>
        <NTabs type="segment" animated>
          <NTabPane name="recipe" tab="Recipe">
            主题意图
          </NTabPane>
          <NTabPane name="artifacts" tab="产物">
            组件变量
          </NTabPane>
          <NTabPane name="audit" tab="审计">
            覆盖报告
          </NTabPane>
        </NTabs>
        <NSteps :current="2" size="small" class="sample-secondary-row">
          <NStep title="Recipe" />
          <NStep title="构建" />
          <NStep title="验证" />
        </NSteps>
        <NPagination :item-count="120" :page-size="20" class="sample-secondary-row" />
      </div>
      <div>
        <h3>数据展示</h3>
        <NCard title="公共变量" size="small">
          <template #header-extra>
            <NTag size="small">
              {{ themeCatalog.length }} 套
            </NTag>
          </template>
          <NSpace align="center">
            <NAvatar>TK</NAvatar>
            <div class="sample-copy">
              <strong>组件覆盖报告</strong>
              <span>颜色、排版、圆角、密度与阴影</span>
            </div>
          </NSpace>
          <NProgress type="line" :percentage="82" status="success" class="sample-secondary-row" />
        </NCard>
      </div>
    </div>

    <div class="sample-block">
      <h3>反馈与浮层</h3>
      <div class="feedback-grid">
        <NAlert type="info" title="信息">
          运行时加载主题目录。
        </NAlert>
        <NAlert type="success" title="成功">
          组件覆盖报告已生成。
        </NAlert>
        <NAlert type="warning" title="警告">
          依赖升级后需要审查变量差异。
        </NAlert>
        <NAlert type="error" title="错误">
          加载失败时回退上一主题。
        </NAlert>
      </div>
      <NSpace wrap class="sample-secondary-row">
        <NTooltip trigger="hover">
          <template #trigger>
            <NButton>悬浮提示</NButton>
          </template>
          浮层文字使用当前主题
        </NTooltip>
        <NPopover trigger="click">
          <template #trigger>
            <NButton>气泡卡片</NButton>
          </template>
          Theme Recipe 与官方变量基线
        </NPopover>
      </NSpace>
    </div>

    <div class="sample-grid sample-block">
      <div>
        <h3>加载状态</h3>
        <NSkeleton text :repeat="3" />
      </div>
      <div>
        <h3>空状态</h3>
        <NEmpty description="暂无待修复的覆盖问题" />
      </div>
    </div>
  </section>
</template>
