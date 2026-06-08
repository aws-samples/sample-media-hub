<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <strong class="font-semibold text-gray-900 dark:text-white"
    >{{ t('i18n.lang') }}</strong
  >
  <Select
    v-model="selectedLanguage"
    :options="languages"
    optionLabel="name"
    :placeholder="t('i18n.select')"
    class="w-full md:w-56"
  >
    <template #option="slotProps">
      <div class="flex items-center">
        <span class="material-symbols-outlined mr-2">
          {{ slotProps.option.icon }}
        </span>
        <div>{{ slotProps.option.name }}</div>
      </div>
    </template>

    <template #value="slotProps">
      <div class="flex items-center">
        <span class="material-symbols-outlined mr-2">
          {{ slotProps.value.icon }}
        </span>
        <div>{{ slotProps.value.name }}</div>
      </div>
    </template>
  </Select>
  <p class="mx-1 mb-3 text-gray-500 dark:text-gray-400">
    {{ t('i18n.warning') }}
  </p>
  <hr>
</template>

<script setup lang="ts">
import { usePrimeVue } from 'primevue/config';
import { ref, watch } from 'vue';
import { setLocale, t } from '@/i18n/index';
import { LanguageCode } from '@/types';

interface LanguageOps {
  name: string;
  code: string;
  icon: string;
  languageCode: LanguageCode;
}

const selectedLanguage = ref();
const languages = ref<LanguageOps[]>([
  {
    name: 'Japanese',
    code: 'JP',
    languageCode: LanguageCode.JA_JP,
    icon: 'language_japanese_kana',
  },
  {
    name: 'English',
    code: 'US',
    languageCode: LanguageCode.EN_US,
    icon: 'language_us',
  },
]);

const languageCode = localStorage.getItem('languageCode');
if (languageCode) {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-comparison
  selectedLanguage.value = languages.value.find(
    (l) => l.languageCode === languageCode,
  );
}

const primeConfig = usePrimeVue().config;

watch(selectedLanguage, () => {
  const locale = setLocale(selectedLanguage.value.languageCode);
  primeConfig.locale = { ...locale };
});
</script>
