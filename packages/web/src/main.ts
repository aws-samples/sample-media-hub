// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import './boot';

import 'primeicons/primeicons.css';
import '@/assets/styles.scss';
import '@/assets/tailwind.css';

import Aura from '@primeuix/themes/aura';
import { definePreset } from '@primevue/themes';
import { createPinia } from 'pinia';
import PrimeVue from 'primevue/config';
import ConfirmationService from 'primevue/confirmationservice';
import ToastService from 'primevue/toastservice';
import { createApp, markRaw } from 'vue';
import { AuthStore } from '@/stores/auth';
import App from './App.vue';
import { setLocale } from './i18n';

import router from './router';

const app = createApp(App);
const pinia = createPinia();

pinia.use(({ store }) => {
  store.router = markRaw(router);
});

app.use(pinia);
app.use(router);

// Auth router
await AuthStore().loadUser();

router.beforeResolve((to, _, next) => {
  if (to.matched.some((record) => record.meta.requiresAuth)) {
    if (AuthStore().isAuthenticated) {
      next();
    } else {
      next({
        name: 'login',
        // query: { next: to.fullPath },
      });
    }
  } else {
    next();
  }
});

const MyPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{indigo.50}',
      100: '{indigo.100}',
      200: '{indigo.200}',
      300: '{indigo.300}',
      400: '{indigo.400}',
      500: '{indigo.500}',
      600: '{indigo.600}',
      700: '{indigo.700}',
      800: '{indigo.800}',
      900: '{indigo.900}',
      950: '{indigo.950}',
    },
  },
});

app.use(PrimeVue, {
  theme: {
    preset: MyPreset,
    options: {
      prefix: 'p',
      darkModeSelector: '.app-dark',
      cssLayer: false,
    },
  },
  locale: {
    ...setLocale(),
  },
});

app.use(ToastService);
app.use(ConfirmationService);

app.mount('#app');
