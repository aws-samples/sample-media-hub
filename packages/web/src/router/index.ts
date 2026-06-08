// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: () => import('@/layout/AppLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: '/',
          name: 'main',
          meta: { requiresAuth: true },
          component: () => import('@/pages/MainPage.vue'),
        },
        {
          path: '/pools/:poolId',
          name: 'pool-detail',
          meta: { requiresAuth: true },
          component: () => import('@/pages/pools/PoolDetailPage.vue'),
        },
      ],
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/pages/LoginPage.vue'),
    },
    {
      path: '/logout',
      name: 'logout',
      component: () => import('@/pages/LogoutPage.vue'),
    },
    {
      path: '/:catchAll(.*)*',
      component: () => import('@/pages/ErrorPage.vue'),
    },
  ],
});

export default router;
