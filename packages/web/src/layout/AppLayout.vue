<script setup lang="ts">
// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { computed } from 'vue';
import { useLayout } from '@/layout/composables/layout';
import { AuthStore } from '@/stores/auth';
import AppFooter from './AppFooter.vue';
import AppTopbar from './AppTopbar.vue';

const { layoutConfig, layoutState } = useLayout();

const containerClass = computed(() => {
  return {
    'layout-overlay': layoutConfig.menuMode === 'overlay',
    'layout-static': layoutConfig.menuMode === 'static',
    'layout-static-inactive':
      layoutState.staticMenuDesktopInactive &&
      layoutConfig.menuMode === 'static',
    'layout-overlay-active': layoutState.overlayMenuActive,
    'layout-mobile-active': layoutState.staticMenuMobileActive,
  };
});
</script>

<template>
  <div
    class="layout-wrapper"
    :class="containerClass"
    v-if="AuthStore().isAuthenticated"
  >
    <app-topbar></app-topbar>
    <div class="layout-main-container">
      <div class="layout-main"><router-view></router-view></div>
      <app-footer></app-footer>
    </div>
    <div class="layout-mask animate-fadein"></div>
  </div>
  <Toast />
</template>
