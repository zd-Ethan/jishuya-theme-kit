<script setup lang="ts">
import { Message } from '@arco-design/web-vue';
import {
  IconDown,
  IconDownload,
  IconPlus,
  IconSettings,
  IconUser,
} from '@arco-design/web-vue/es/icon';
import { ref } from 'vue';

import { themeCatalog } from '@jishuya-ui/theme-kit';

const inputValue = ref('主题变量预览');
const selectedValue = ref('medium');
const numberValue = ref(82);
const dateValue = ref('2026-08-03');
const checkboxValue = ref(true);
const switchValue = ref(true);
const radioValue = ref('stable');
const sliderValue = ref(68);
const modalVisible = ref(false);

function showMessage(): void {
  Message.success('状态反馈使用当前 Arco 主题');
}
</script>

<template>
  <section class="preview-section arco-section" data-testid="arco-preview-section">
    <header class="section-heading">
      <div>
        <span class="library-index">A</span>
        <div><h2>Arco Design Vue</h2><p>完整 Less 编译主题</p></div>
      </div>
      <span class="version-label">2.58.x</span>
    </header>

    <div class="sample-block">
      <h3>操作与状态</h3>
      <a-space wrap>
        <a-button type="primary" data-contrast-check>
          <template #icon>
            <IconPlus />
          </template>
          新建主题
        </a-button>
        <a-button>次要操作</a-button>
        <a-button type="outline">
          描边按钮
        </a-button>
        <a-button type="dashed">
          虚线按钮
        </a-button>
        <a-button type="text">
          文字按钮
        </a-button>
        <a-button type="primary" status="success" data-contrast-check>
          校验通过
        </a-button>
        <a-button type="primary" status="warning" data-contrast-check>
          存在警告
        </a-button>
        <a-button type="primary" status="danger" data-contrast-check>
          危险操作
        </a-button>
        <a-button loading>
          加载中
        </a-button>
        <a-button disabled>
          已禁用
        </a-button>
        <a-button shape="circle" aria-label="下载主题">
          <IconDownload />
        </a-button>
      </a-space>
      <a-space wrap class="sample-secondary-row">
        <a-tag color="arcoblue">
          Primary
        </a-tag>
        <a-tag color="green">
          Success
        </a-tag>
        <a-tag color="orange">
          Warning
        </a-tag>
        <a-tag color="red">
          Error
        </a-tag>
        <a-badge :count="8">
          <a-button size="small">
            待处理
          </a-button>
        </a-badge>
      </a-space>
    </div>

    <div class="sample-block">
      <h3>输入与选择</h3>
      <div class="control-grid">
        <a-input
          v-model="inputValue"
          allow-clear
          placeholder="输入主题名称"
          data-surface-contrast-check
        />
        <a-input model-value="重复的主题 ID" error data-surface-contrast-check>
          <template #prefix>
            <IconSettings />
          </template>
        </a-input>
        <a-select v-model="selectedValue" placeholder="选择密度" data-surface-contrast-check>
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
        <a-input-number
          v-model="numberValue"
          :min="1"
          :max="999"
          data-surface-contrast-check
        />
        <a-date-picker
          v-model="dateValue"
          class="full-width-control"
          data-surface-contrast-check
        />
        <a-input-password default-value="theme-preview" allow-clear data-surface-contrast-check />
        <a-textarea
          model-value="Theme Recipe"
          data-testid="arco-textarea"
          data-surface-contrast-check
        />
      </div>
      <div class="choice-grid sample-secondary-row">
        <a-checkbox v-model="checkboxValue">
          自动校验
        </a-checkbox>
        <a-radio-group v-model="radioValue" type="button">
          <a-radio value="draft">
            草稿
          </a-radio>
          <a-radio value="stable">
            稳定
          </a-radio>
        </a-radio-group>
        <span class="inline-control"><a-switch v-model="switchValue" />启用缓存</span>
        <a-slider v-model="sliderValue" :style="{ width: '180px' }" />
      </div>
    </div>

    <div class="sample-grid sample-block">
      <div>
        <h3>导航与进度</h3>
        <a-breadcrumb>
          <a-breadcrumb-item>主题</a-breadcrumb-item>
          <a-breadcrumb-item>Inspired</a-breadcrumb-item>
          <a-breadcrumb-item>当前主题</a-breadcrumb-item>
        </a-breadcrumb>
        <a-steps :current="2" size="small" class="sample-secondary-row">
          <a-step>Recipe</a-step>
          <a-step>构建</a-step>
          <a-step>验证</a-step>
        </a-steps>
        <a-pagination :total="120" :page-size="20" simple class="sample-secondary-row" />
      </div>
      <div>
        <h3>数据展示</h3>
        <a-card title="主题构建" :bordered="true" size="small">
          <template #extra>
            <a-link>查看报告</a-link>
          </template>
          <a-space align="center">
            <a-avatar><IconUser /></a-avatar>
            <div class="sample-copy">
              <strong>{{ themeCatalog.length }} 套主题已同步</strong>
              <span>Recipe、产物与目录保持同源</span>
            </div>
          </a-space>
          <a-progress :percent="0.82" status="success" class="sample-secondary-row" />
        </a-card>
      </div>
    </div>

    <div class="sample-block">
      <h3>反馈与消息</h3>
      <div class="feedback-grid">
        <a-alert type="info" title="信息">
          主题资源将按需加载。
        </a-alert>
        <a-alert type="success" title="成功">
          变量覆盖检查通过。
        </a-alert>
        <a-alert type="warning" title="警告">
          依赖升级后需要重新提取目录。
        </a-alert>
        <a-alert type="error" title="错误">
          资源失败时保留上一主题。
        </a-alert>
      </div>
      <a-space wrap class="sample-secondary-row">
        <a-button @click="showMessage">
          显示消息
        </a-button>
        <a-tooltip content="浮层仍位于预览 iframe 内">
          <a-button>悬浮提示</a-button>
        </a-tooltip>
        <a-popover title="变量来源">
          <a-button>气泡卡片</a-button>
          <template #content>
            Theme Recipe 与官方变量基线
          </template>
        </a-popover>
        <a-popconfirm content="确认重新构建当前主题？">
          <a-button>确认提示</a-button>
        </a-popconfirm>
        <a-dropdown>
          <a-button>更多操作 <IconDown /></a-button>
          <template #content>
            <a-doption>导出主题</a-doption>
            <a-doption>查看变量</a-doption>
          </template>
        </a-dropdown>
        <a-button @click="modalVisible = true">
          打开弹窗
        </a-button>
      </a-space>
    </div>

    <div class="sample-grid sample-block">
      <div>
        <h3>加载状态</h3>
        <a-skeleton animation>
          <a-skeleton-line :rows="3" />
        </a-skeleton>
      </div>
      <div>
        <h3>空状态</h3>
        <a-empty description="暂无待修复的主题问题" />
      </div>
    </div>

    <a-modal v-model:visible="modalVisible" title="Arco 主题弹窗" :width="420">
      弹窗及其挂载节点均位于预览 iframe 内，用于检查遮罩、表面、文字和操作按钮。
    </a-modal>
  </section>
</template>
