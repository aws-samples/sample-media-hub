// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type {
  EmbeddingModelIdSchema,
  PoolItemSchema,
  UpdatePoolRequestSchema,
} from '@media-hub/core/api/schemas';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { z } from 'zod';

// Types from schemas
export type Pool = z.infer<typeof PoolItemSchema>;
export type UpdatePoolRequest = z.infer<typeof UpdatePoolRequestSchema>;
export type EmbeddingModelId = z.infer<typeof EmbeddingModelIdSchema>;

export const usePoolsStore = defineStore('pools', () => {
  // State
  const pools = ref<Pool[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  // Getters
  const poolCount = computed(() => pools.value.length);
  const hasNoPools = computed(
    () => pools.value.length === 0 && !isLoading.value,
  );

  // Actions
  const loadPools = async () => {
    isLoading.value = true;
    error.value = null;
    pools.value = [];

    try {
      const { getPools } = await import('@/api/pools');
      const response = await getPools();
      pools.value = response.pools;
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load pools';
      console.error('Failed to load pools:', err);

      // Mock data (for development - fallback when API fails)
      pools.value = [];
    } finally {
      isLoading.value = false;
    }
  };

  const createPool = async (
    embeddingModelId: EmbeddingModelId,
    embeddingDimension: number,
  ): Promise<Pool | null> => {
    error.value = null;

    try {
      const { createPool: createPoolApi } = await import('@/api/pools');
      const request = { embeddingModelId, embeddingDimension };
      const response = await createPoolApi(request);
      const newPool = response.pool;

      pools.value.unshift(newPool);
      return newPool;
    } catch (err) {
      error.value =
        err instanceof Error ? err.message : 'Failed to create pool';
      console.error('Failed to create pool:', err);
      return null;
    }
  };

  const updatePool = async (
    poolId: string,
    updates: UpdatePoolRequest,
  ): Promise<Pool | null> => {
    error.value = null;

    try {
      const { updatePool: updatePoolApi } = await import('@/api/pools');
      const response = await updatePoolApi(poolId, updates);
      const updatedPool = response.pool;

      const poolIndex = pools.value.findIndex((p) => p.PK === poolId);
      if (poolIndex !== -1) {
        pools.value[poolIndex] = updatedPool;
      }

      return updatedPool;
    } catch (err) {
      error.value =
        err instanceof Error ? err.message : 'Failed to update pool';
      console.error('Failed to update pool:', err);
      return null;
    }
  };

  const deletePool = async (poolId: string): Promise<void> => {
    // Optimistic update: Remove from UI immediately
    const poolIndex = pools.value.findIndex((p) => p.PK === poolId);
    const deletedPool = poolIndex !== -1 ? pools.value[poolIndex] : null;

    if (poolIndex !== -1) {
      pools.value.splice(poolIndex, 1);
    }

    try {
      const { deletePool: deletePoolApi } = await import('@/api/pools');
      await deletePoolApi(poolId);
    } catch (err) {
      // Rollback on error
      if (deletedPool && poolIndex !== -1) {
        pools.value.splice(poolIndex, 0, deletedPool);
      }
      error.value =
        err instanceof Error ? err.message : 'Failed to delete the pool';
      console.error('Failed to delete the pool:', err);
      throw err;
    }
  };

  const clearError = () => {
    error.value = null;
  };

  return {
    // State
    pools,
    isLoading,
    error,

    // Getters
    poolCount,
    hasNoPools,

    // Actions
    loadPools,
    createPool,
    updatePool,
    deletePool,
    clearError,
  };
});
