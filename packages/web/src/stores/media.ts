// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { MediaItemSchema } from '@media-hub/core/api/schemas';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { z } from 'zod';
import * as mediaApi from '@/api/media';

export type MediaItem = z.infer<typeof MediaItemSchema>;

export const useMediaStore = defineStore('media', () => {
  // State
  const mediaList = ref<MediaItem[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  // Getters
  const hasNoMedia = computed(() => mediaList.value.length === 0);
  const mediaCount = computed(() => mediaList.value.length);
  const processingMedia = computed(() =>
    mediaList.value.filter((m) => {
      const allCompleted = m.processingState.steps.every(
        (s) => s.status === 'COMPLETED',
      );
      const hasFailed = m.processingState.steps.some(
        (s) => s.status === 'FAILED',
      );
      return !allCompleted && !hasFailed;
    }),
  );
  const completedMedia = computed(() =>
    mediaList.value.filter((m) =>
      m.processingState.steps.every((s) => s.status === 'COMPLETED'),
    ),
  );
  const failedMedia = computed(() =>
    mediaList.value.filter((m) =>
      m.processingState.steps.some((s) => s.status === 'FAILED'),
    ),
  );

  // Actions
  const loadMedia = async (poolId: string) => {
    isLoading.value = true;
    error.value = null;

    try {
      const response = await mediaApi.getMediaList(poolId);
      mediaList.value = response.media;
    } catch (err) {
      error.value =
        err instanceof Error
          ? err.message
          : `Failed to load media: ${String(err)}`;
      console.error('Failed to load media:', err);
    } finally {
      isLoading.value = false;
    }
  };

  const getMediaById = async (poolId: string, mediaId: string) => {
    try {
      const response = await mediaApi.getMediaDetails(poolId, mediaId);
      return response.media;
    } catch (err) {
      console.error('Failed to get media details:', err);
      throw err;
    }
  };

  const updateMediaStatus = (
    mediaId: string,
    processingState?: MediaItem['processingState'],
    updatedAt?: string,
    metadata?: string,
  ) => {
    const media = mediaList.value.find((m) => m.mediaId === mediaId);
    if (!media) return;

    if (processingState) media.processingState = processingState;
    if (metadata !== undefined) media.metadata = metadata;
    media.updatedAt = updatedAt || new Date().toISOString();
  };

  const addMedia = (media: MediaItem) => {
    mediaList.value.unshift(media);
  };

  const removeMedia = (mediaId: string) => {
    const index = mediaList.value.findIndex((m) => m.mediaId === mediaId);
    if (index !== -1) {
      mediaList.value.splice(index, 1);
    }
  };

  const clearMedia = () => {
    mediaList.value = [];
  };

  return {
    // State
    mediaList,
    isLoading,
    error,

    // Getters
    hasNoMedia,
    mediaCount,
    processingMedia,
    completedMedia,
    failedMedia,

    // Actions
    loadMedia,
    getMediaById,
    updateMediaStatus,
    addMedia,
    removeMedia,
    clearMedia,
  };
});
