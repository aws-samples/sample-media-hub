<script setup lang="ts">
// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { useToast } from 'primevue/usetoast';
import { ref } from 'vue';
import NewPasswordRequired from '@/components/auth/NewPasswordRequired.vue';
import { t } from '@/i18n';
import { useLayout } from '@/layout/composables/layout';
import { AuthStore } from '@/stores/auth';

const email = ref('');
const password = ref('');
const loading = ref(false);
const auth = AuthStore();
const toast = useToast();
const emit = defineEmits(['signin']);

const { isDarkTheme } = useLayout();

const doLogin = async () => {
  try {
    loading.value = true;
    await auth.login({
      password: password.value,
      username: email.value,
    });

    emit('signin', true);
  } catch (e) {
    toast.add({
      severity: 'error',
      summary: 'Unauthorized',
      detail: e,
      life: 3000,
    });

    await auth.logOut();
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <NewPasswordRequired
    v-if="AuthStore().newPasswordRequired"
    @password-set="emit('signin', true)"
  > </NewPasswordRequired>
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

          <div>
            <label
              for="email1"
              class="text-surface-900 dark:text-surface-0 mb-2 block text-xl font-medium"
              >{{ t('login.email') }}</label
            >
            <InputText
              id="email1"
              type="email"
              :placeholder="t('login.email_address')"
              class="mb-8 w-full md:w-[30rem]"
              v-model.trim="email"
            />

            <label
              for="password1"
              class="text-surface-900 dark:text-surface-0 mb-2 block text-xl font-medium"
              >{{ t('login.password') }}</label
            >
            <Password
              id="password1"
              v-model="password"
              :placeholder="t('login.password')"
              :toggleMask="true"
              class="mb-4"
              fluid
              :feedback="false"
              spellcheck="false"
              @keyup.enter="doLogin"
            ></Password>

            <div class="mb-8 mt-2 flex items-center justify-between gap-8">
              <!-- <div class="flex items-center">
                                <Checkbox v-model="checked" id="rememberme1" binary class="mr-2"></Checkbox>
                                <label for="rememberme1">{{ t('login.remember_me') }}</label>
                            </div> -->
              <!-- <span class="ml-2 cursor-pointer text-right font-medium text-primary no-underline">{{ t('login.forgot_password') }}</span> -->
            </div>
            <Button
              :label="t('login.sign_in')"
              class="w-full"
              @click="doLogin"
              :loading="loading"
            ></Button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
