<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <div
    class="media-item cursor-pointer rounded-lg border p-3 transition-colors"
    :class="
      isSelected
        ? 'dark:border-primary dark:bg-primary dark:text-primary-contrast border-blue-200 bg-blue-50'
        : 'dark:hover:bg-primary-900 hover:bg-gray-100'
    "
    @click="$emit('select', media.mediaId)"
  >
    <div class="flex items-center space-x-3">
      <!-- Media Type Icon -->
      <div class="flex-shrink-0">
        <div
          class="flex h-10 w-10 items-center justify-center rounded-lg"
          :class="getIconBackground(media.mediaType)"
        >
          <i :class="getMediaIcon(media.mediaType)" class="text-white"></i>
        </div>
      </div>

      <!-- Media Info -->
      <div class="min-w-0 flex-1">
        <div class="flex items-center justify-between">
          <p
            class="truncate text-sm font-medium"
            v-tooltip.top="media.fileName"
          >
            {{ media.fileName }}
          </p>
          <div class="flex items-center gap-2">
            <MediaStatusBadge :media="media" size="small" />
            <Button
              icon="pi pi-trash"
              text
              size="small"
              severity="danger"
              :disabled="isDeleting"
              :loading="isDeleting"
              @click.stop="$emit('delete', media.mediaId)"
            />
          </div>
        </div>

        <div class="mt-1 flex items-center justify-between">
          <p class="truncate text-xs">
            {{ getFileExtension(media.extension) }}
          </p>
          <p class="text-xs">{{ formatDate(media.createdAt) }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import MediaStatusBadge from '@/components/media/MediaStatusBadge.vue';
import type { MediaItem } from '@/stores/media';

interface Props {
  media: MediaItem;
  isSelected: boolean;
  isDeleting?: boolean;
}

interface Emits {
  select: [mediaId: string];
  delete: [mediaId: string];
}

defineProps<Props>();
defineEmits<Emits>();

const getMediaIcon = (mediaType: string) => {
  if (mediaType.startsWith('video/')) return 'pi pi-play';
  if (mediaType.startsWith('image/')) return 'pi pi-image';
  if (mediaType.startsWith('audio/')) return 'pi pi-volume-up';
  return 'pi pi-file';
};

const getIconBackground = (mediaType: string) => {
  if (mediaType.startsWith('video/')) return 'bg-red-500';
  if (mediaType.startsWith('image/')) return 'bg-green-500';
  if (mediaType.startsWith('audio/')) return 'bg-purple-500';
  return 'bg-gray-500';
};

const getFileExtension = (extension: string) => {
  return extension.toUpperCase();
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInHours = Math.floor(
    (now.getTime() - date.getTime()) / (1000 * 60 * 60),
  );

  if (diffInHours < 1) {
    return 'Just now';
  } else if (diffInHours < 24) {
    return `${diffInHours}h ago`;
  } else {
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays}d ago`;
  }
};
</script>
