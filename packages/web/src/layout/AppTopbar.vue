<script setup lang="ts">
// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import Button from 'primevue/button';
import { t } from '@/i18n';
import { useLayout } from '@/layout/composables/layout';

const { toggleDarkMode, isDarkTheme } = useLayout();
</script>

<template>
  <div class="layout-topbar">
    <div class="layout-topbar-logo-container">
      <router-link to="/" class="layout-topbar-logo">
        <img
          :src="isDarkTheme ? '/mediahub-dark.svg' : '/mediahub-light.svg'"
          alt="MediaHub logo"
          class="mx-auto w-9"
        >
        <span>MediaHub</span>
      </router-link>
    </div>

    <div class="layout-topbar-actions">
      <div class="layout-config-menu">
        <button
          type="button"
          class="layout-topbar-action"
          @click="toggleDarkMode"
        >
          <i
            :class="['pi', { 'pi-moon': isDarkTheme, 'pi-sun': !isDarkTheme }]"
          ></i>
        </button>
      </div>

      <button
        type="button"
        class="layout-topbar-menu-button layout-topbar-action"
        v-styleclass="{
          selector: '@next',
          enterFromClass: 'hidden',
          enterActiveClass: 'animate-scalein',
          leaveToClass: 'hidden',
          leaveActiveClass: 'animate-fadeout',
          hideOnOutsideClick: true,
        }"
      >
        <i class="pi pi-ellipsis-v"></i>
      </button>

      <div class="layout-topbar-menu hidden lg:block">
        <div class="layout-topbar-menu-content">
          <button type="button" class="layout-topbar-action">
            <i class="pi pi-user"></i>
            <span>{{ t('profile') }}</span>
          </button>
          <Button
            class="layout-topbar-action"
            rounded
            text
            aria-label="Sign out"
            as="router-link"
            to="/logout"
          >
            <i class="pi pi-sign-out"></i>
            <span>{{ t('login.signout') }}</span>
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
