<script setup lang="ts">
import { ref } from 'vue';

interface AuditRow {
  id: number;
  name: string;
  owner: string;
  status: '已通过' | '检查中' | '待确认' | '失败';
  updatedAt: string;
}

const keyword = ref('');
const currentPage = ref(1);
const pageSize = ref(10);

const tableData: AuditRow[] = [
  { id: 1001, name: '主题目录同步', owner: 'Theme Kit', status: '已通过', updatedAt: '10:21' },
  { id: 1002, name: '组件变量覆盖', owner: 'Adapters', status: '检查中', updatedAt: '10:18' },
  { id: 1003, name: '按需资源加载', owner: 'Runtime', status: '已通过', updatedAt: '10:12' },
  { id: 1004, name: '视觉回归快照', owner: 'Studio', status: '待确认', updatedAt: '10:06' },
  { id: 1005, name: '失败回退路径', owner: 'Runtime', status: '失败', updatedAt: '09:58' },
  { id: 1006, name: '发布清单校验', owner: 'Release', status: '已通过', updatedAt: '09:42' },
];
</script>

<template>
  <section class="preview-section vxe-section" data-testid="vxe-preview-section">
    <header class="section-heading">
      <div>
        <span class="library-index">V</span>
        <div><h2>VXETable</h2><p>仅覆盖颜色变量</p></div>
      </div>
      <span class="version-label">4.19.x</span>
    </header>

    <div class="sample-block vxe-toolbar-row">
      <div>
        <h3>工具栏与输入</h3>
        <div class="vxe-toolbar-controls">
          <vxe-input v-model="keyword" placeholder="搜索检查项" clearable></vxe-input>
          <vxe-button status="primary">
            新建检查
          </vxe-button>
          <vxe-button>刷新</vxe-button>
          <vxe-button status="danger">
            删除
          </vxe-button>
          <vxe-button disabled>
            已禁用
          </vxe-button>
        </div>
      </div>
    </div>

    <div class="sample-block">
      <h3>表格状态</h3>
      <vxe-table
        :data="tableData"
        :row-config="{ isCurrent: true, isHover: true }"
        :checkbox-config="{ highlight: true }"
        stripe
        border
        height="334"
        show-overflow
      >
        <vxe-column type="checkbox" width="48"></vxe-column>
        <vxe-column field="id" title="编号" width="100"></vxe-column>
        <vxe-column field="name" title="检查项" min-width="210"></vxe-column>
        <vxe-column field="owner" title="负责模块" min-width="140"></vxe-column>
        <vxe-column field="status" title="状态" width="120">
          <template #default="{ row }">
            <span class="audit-status" :data-status="row.status">{{ row.status }}</span>
          </template>
        </vxe-column>
        <vxe-column field="updatedAt" title="更新时间" width="110"></vxe-column>
      </vxe-table>
      <div class="vxe-pager-row">
        <span>共 48 条检查记录</span>
        <vxe-pager
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :total="48"
          :page-sizes="[10, 20, 50]"
          :layouts="['PrevPage', 'JumpNumber', 'NextPage', 'Sizes']"
        ></vxe-pager>
      </div>
    </div>
  </section>
</template>
