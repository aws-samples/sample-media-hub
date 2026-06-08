<script lang="ts" setup>
// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { onMounted } from 'vue';
import { AuthStore } from '@/stores/auth';

onMounted(async () => {
  const authStore = AuthStore();
  await authStore.logOut();
  await authStore.reset();
});
</script>

<template>
  <div></div>
</template>
