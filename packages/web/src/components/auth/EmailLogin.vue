<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <div
    class="bg-surface-50 dark:bg-surface-950 flex min-h-screen min-w-[100vw] items-center justify-center overflow-hidden"
  >
    <Toast />
    <div class="flex flex-col items-center justify-center">
      <div
        style="
          border-radius: 56px;
          padding: 0.3rem;
          background: linear-gradient(180deg, var(--primary-color) 10%, rgba(33, 150, 243, 0) 30%);
        "
      >
        <div
          class="bg-surface-0 dark:bg-surface-900 w-full px-8 py-20 sm:px-20"
          style="border-radius: 53px"
        >
          <div class="mb-8 text-center">
            <img
              :src="isDarkTheme ? '/mediahub-dark.svg' : '/mediahub-light.svg'"
              alt="MediaHub logo"
              class="mx-auto w-24 rounded text-white"
            >
            <div
              class="text-surface-900 dark:text-surface-0 mb-4 text-3xl font-medium"
            >
              {{ t('login.welcome') }}
            </div>
            <span class="text-muted-color font-medium"
              >{{ t('login.login_instruction') }}</span
            >
          </div>

          <div v-if="!auth.emailCodeChallengeRequired">
            <label
              class="text-surface-900 dark:text-surface-0 mb-2 block text-xl font-medium"
              >{{ t('login.email') }}</label
            >
            <InputText
              type="email"
              :placeholder="t('login.email_address')"
              class="mb-8 w-full md:w-[30rem]"
              v-model="email"
              translate="no"
              spellcheck="false"
              autocapitalize="false"
            />
          </div>

          <div v-else>
            <label
              for="code"
              class="text-surface-900 dark:text-surface-0 mb-2 block text-xl font-medium"
              >{{ t('login.email_code') }}</label
            >
            <InputText
              id="code"
              type="number"
              :placeholder="t('login.email_code')"
              class="mb-8 w-full md:w-[30rem]"
              v-model="code"
              translate="no"
              spellcheck="false"
              autocapitalize="false"
            />
          </div>

          <div class="flex flex-row items-center gap-2">
            <Button
              :label="auth.emailCodeChallengeRequired ? t('buttons.submit') : t('login.sign_in')"
              @click="login"
              :loading="loading"
            ></Button>
            <Button
              v-if="auth.emailCodeChallengeRequired"
              :label="t('buttons.back')"
              @click="((auth.emailCodeChallengeRequired = false), auth.$reset())"
              :loading="loading"
              variant="outlined"
              severity="info"
              icon="pi pi-arrow-left"
            ></Button>
          </div>

          <Divider></Divider>
          <div class="flex w-[25rem] flex-col gap-4">
            <LanguageSelector></LanguageSelector>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { useToast } from 'primevue';
import { onBeforeMount, ref } from 'vue';
import { useRouter } from 'vue-router';
import { t } from '@/i18n';
import { useLayout } from '@/layout/composables/layout';
import { AuthStore } from '@/stores/auth';
import LanguageSelector from '../config/LanguageSelector.vue';

const email = ref();
const code = ref();
const auth = AuthStore();
const loading = ref(false);
const router = useRouter();
const toast = useToast();

const { isDarkTheme } = useLayout();

async function login() {
  try {
    if (email.value && !auth.emailCodeChallengeRequired) {
      loading.value = true;
      await auth.logOut();
      await auth.emailLogin(email.value).finally(() => {
        loading.value = false;
      });
    }

    if (code.value && auth.emailCodeChallengeRequired) {
      await auth.confirmSignInEmailCode(code.value).finally(() => {
        loading.value = false;
      });
      if (auth.isAuthenticated) await router.push({ name: 'main' });
    }
  } catch (e) {
    if (e instanceof Error)
      toast.add({
        summary: e.message,
        severity: 'error',
      });
    code.value = '';
    email.value = '';
    await AuthStore().logOut();
    AuthStore().$reset();
  }
}

onBeforeMount(async () => {
  if (auth.isAuthenticated) await router.push({ name: 'main' });
  else {
    await AuthStore().logOut();
  }
});
</script>

<style lang="scss">
.login {
  min-width: 30vw;
  width: max-content;
}
</style>
