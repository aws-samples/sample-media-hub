// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { setDefaultOptions } from 'date-fns';
import { enUS, es, ja as fnsJa } from 'date-fns/locale';
import {
  type PrimeVueConfiguration,
  type PrimeVueLocaleOptions,
  usePrimeVue,
} from 'primevue/config';
import { LanguageCode } from '@/types';
import { getPath } from '@/utils/object';
import { en } from './en';
import { ja } from './ja';

export function browserLanguage() {
  return navigator.language.split('-')[0] || 'ja';
}

export function setLocale(languageCode?: string): PrimeVueLocaleOptions {
  const locale: string | undefined =
    languageCode ||
    localStorage.getItem('languageCode') ||
    browserLanguage() ||
    undefined;

  if (locale) {
    if (locale.includes('en')) {
      localStorage.setItem('languageCode', LanguageCode.EN_US);
      setDefaultOptions({ locale: enUS });
      return en;
    }
    if (locale.includes('ja')) {
      localStorage.setItem('languageCode', LanguageCode.JA_JP);
      setDefaultOptions({ locale: fnsJa });
      return ja;
    }
    if (locale.includes('es')) {
      localStorage.setItem('languageCode', LanguageCode.EN_US);
      setDefaultOptions({ locale: es });
      return en;
    }
  }

  // Default
  localStorage.setItem('languageCode', LanguageCode.JA_JP);
  return ja;
}

export function t(key: string, config?: PrimeVueConfiguration) {
  if (config) return getPath<string>(config.locale, key, key);
  return getPath<string>(usePrimeVue().config.locale, key, key);
}
