// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { fileURLToPath, URL } from 'node:url';
import { PrimeVueResolver } from '@primevue/auto-import-resolver';
import vue from '@vitejs/plugin-vue';
import Components from 'unplugin-vue-components/vite';
import { defineConfig } from 'vite';
import vueDevTools from 'vite-plugin-vue-devtools';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    Components({
      resolvers: [PrimeVueResolver()],
    }),
  ],
  optimizeDeps: {
    include: [
      '@primevue/forms/form',
      'primevue/tabs',
      'primevue/tabpanels',
      'primevue/tabpanel',
      'primevue/tablist',
      'primevue/tab',
      'primevue/fileupload',
      'primevue/textarea',
      'primevue/breadcrumb',
      'primevue/carousel',
      'primevue/tag',
      'primevue/skeleton',
      'primevue/image',
      'primevue/listbox',
      'primevue/tooltip',
      'primevue/select',
      'primevue/toast',
      'primevue/styleclass',
      'primevue/datatable',
      'primevue/column',
      'primevue/selectbutton',
      'primevue/divider',
      'primevue/inputtext',
    ],
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        // api: 'modern-compiler', // or "modern"
      },
    },
  },
  esbuild: {
    supported: {
      'top-level-await': true, //browsers can handle top-level-await features
    },
  },
});
