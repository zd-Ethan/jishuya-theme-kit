import ArcoVue from '@arco-design/web-vue';
import { createApp } from 'vue';
import VxeUIBase from 'vxe-pc-ui';
import VxeUITable from 'vxe-table';

import PreviewApp from './PreviewApp.vue';
import 'vxe-pc-ui/lib/style.css';
import 'vxe-table/lib/style.css';
import './styles/preview.css';

createApp(PreviewApp).use(ArcoVue).use(VxeUIBase).use(VxeUITable).mount('#app');
