<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <EmailLogin v-if="usePasswordLessLogin"></EmailLogin>
  <LoginForm v-on:signin="handleSignIn"></LoginForm>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import EmailLogin from '@/components/auth/EmailLogin.vue';
import LoginForm from '@/components/auth/LoginForm.vue';
import { AuthStore } from '@/stores/auth';

const router = useRouter();
const usePasswordLessLogin = computed(() => {
  return import.meta.env.VITE_APP_PASSWORDLESS_LOGIN_EMAIL === 'enabled';
});

async function handleSignIn() {
  if (AuthStore().isAuthenticated) {
    await router.push({ name: 'main' });
  }
}

onMounted(async () => {
  if (AuthStore().isAuthenticated) await router.push({ name: 'main' });
});
</script>
