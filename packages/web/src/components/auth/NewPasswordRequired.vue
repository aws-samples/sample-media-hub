<script setup lang="ts">
// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import Dialog from 'primevue/dialog';
import { useToast } from 'primevue/usetoast';
import { computed, ref } from 'vue';
import { t } from '@/i18n';
import { AuthStore } from '@/stores/auth';

const auth = AuthStore();
const visible = ref(true);
const password = ref('');
const passwordRepeat = ref('');
const loading = ref(false);
const isValid = computed(
  () =>
    password.value &&
    passwordRepeat.value &&
    password.value === passwordRepeat.value,
);
const emit = defineEmits(['passwordSet']);
const toast = useToast();

async function setPassword() {
  try {
    loading.value = true;
    const response = await auth.setPassword(password.value);
    if (response.isSignedIn) emit('passwordSet');
    auth.newPasswordRequired = false;
    visible.value = false;
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: 'Password error',
      detail: error,
      life: 3000,
    });
    console.error(error);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="t('login.edit_password')"
    :style="{ width: '25rem' }"
  >
    <span class="text-surface-500 dark:text-surface-400 mb-8 block"
      >{{ t('login.update_your_password') }}</span
    >
    <div class="mb-4 flex items-center gap-4">
      <label for="password" class="w-24 font-semibold"
        >{{ t('login.password') }}</label
      >
      <Password
        v-model="password"
        id="password"
        class="flex-auto"
        autocomplete="off"
        spellcheck="false"
        :toggleMask="true"
        fluid
      />
    </div>
    <div class="mb-8 flex items-center gap-4">
      <label for="passwordRepeat" class="w-24 font-semibold"
        >{{ t('login.repeat_password') }}</label
      >
      <Password
        v-model="passwordRepeat"
        id="passwordRepeat"
        class="flex-auto"
        autocomplete="off"
        spellcheck="false"
        :invalid="!isValid"
        :toggleMask="true"
        fluid
      />
    </div>
    <div class="flex justify-end gap-2">
      <Button
        type="button"
        :label="t('buttons.cancel')"
        severity="secondary"
        @click="visible = false"
      ></Button>
      <Button
        type="button"
        :label="t('buttons.save')"
        @click="setPassword"
        :disabled="!isValid"
        :loading="loading"
      ></Button>
    </div>
  </Dialog>
</template>
