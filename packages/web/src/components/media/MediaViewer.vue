<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <div class="media-viewer">
    <!-- Loading State -->
    <div v-if="isLoadingUrl" class="flex h-64 items-center justify-center">
      <ProgressSpinner />
    </div>

    <!-- Error State -->
    <div v-else-if="urlError" class="flex h-64 items-center justify-center">
      <div class="text-center">
        <i class="pi pi-exclamation-triangle mb-4 text-4xl text-red-500"></i>
        <p class="text-gray-600">Failed to load media</p>
      </div>
    </div>

    <!-- Video Player -->
    <!-- biome-ignore lint/a11y/useMediaCaption: user-uploaded media without authored captions -->
    <video
      v-else-if="isVideo && downloadUrl"
      ref="videoRef"
      :src="downloadUrl"
      controls
      class="h-full w-full rounded-lg object-contain"
      @error="handleMediaError"
      @loadedmetadata="handleVideoLoaded"
    >
      Your browser does not support the video tag.
    </video>

    <!-- Image Viewer -->
    <img
      v-else-if="isImage && downloadUrl"
      :src="downloadUrl"
      :alt="media.fileName"
      class="max-h-full max-w-full rounded-lg object-contain shadow-lg"
      @error="handleMediaError"
    >

    <!-- Audio Player -->
    <div v-else-if="isAudio && downloadUrl" class="w-full max-w-md">
      <div class="rounded-lg bg-white p-6 shadow-lg">
        <div class="mb-4 flex items-center space-x-4">
          <div
            class="flex h-12 w-12 items-center justify-center rounded-full bg-purple-100"
          >
            <i class="pi pi-volume-up text-xl text-purple-600"></i>
          </div>
          <div>
            <h3 class="font-medium text-gray-900">{{ media.fileName }}</h3>
            <p class="text-sm text-gray-500">
              {{ media.extension.toUpperCase() }}
            </p>
          </div>
        </div>
        <!-- biome-ignore lint/a11y/useMediaCaption: user-uploaded media without authored captions -->
        <audio
          :src="downloadUrl"
          controls
          class="w-full"
          @error="handleMediaError"
        >
          Your browser does not support the audio tag.
        </audio>
      </div>
    </div>

    <!-- Unsupported Media Type -->
    <div v-else class="flex h-64 items-center justify-center">
      <div class="text-center">
        <i class="pi pi-file mb-4 text-4xl text-gray-400"></i>
        <p class="mb-2 text-gray-600">{{ media.fileName }}</p>
        <p class="text-sm text-gray-500">
          Preview not available for this file type
        </p>
        <Button
          label="Download"
          icon="pi pi-download"
          @click="handleDownload"
          class="mt-4"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import * as s3Api from '@/api/s3';
import type { MediaItem } from '@/stores/media';

interface Props {
  media: MediaItem;
  poolId?: string;
  startTime?: number;
}

const props = defineProps<Props>();

// State
const downloadUrl = ref<string | null>(null);
const isLoadingUrl = ref(false);
const urlError = ref<string | null>(null);
const videoRef = ref<HTMLVideoElement | null>(null);

// Computed
const isVideo = computed(() => props.media.mediaType.startsWith('video/'));
const isImage = computed(() => props.media.mediaType.startsWith('image/'));
const isAudio = computed(() => props.media.mediaType.startsWith('audio/'));

// Video time seeking
const handleVideoLoaded = () => {
  if (videoRef.value && props.startTime !== undefined) {
    videoRef.value.currentTime = props.startTime;
  }
};

// Watch for startTime changes
watch(
  () => props.startTime,
  (newStartTime) => {
    if (videoRef.value && newStartTime !== undefined) {
      videoRef.value.currentTime = newStartTime;
    }
  },
);

// Methods
const loadDownloadUrl = async () => {
  // Skip loading URL if media is still uploading (s3_uploaded not completed)
  const s3UploadedStep = props.media.processingState.steps.find(
    (s) => s.name === 's3_uploaded',
  );
  if (!s3UploadedStep || s3UploadedStep.status !== 'COMPLETED') return;

  isLoadingUrl.value = true;
  urlError.value = null;

  try {
    const poolId = props.media.PK;
    const response = await s3Api.getDownloadUrl(poolId, props.media.mediaId);
    downloadUrl.value = response.signedUrl;
  } catch (error) {
    urlError.value =
      error instanceof Error ? error.message : 'Failed to load media';
    console.error('Failed to get download URL:', error);
  } finally {
    isLoadingUrl.value = false;
  }
};

const handleMediaError = () => {
  urlError.value = 'Failed to load media file';
};

const handleDownload = () => {
  if (downloadUrl.value) {
    const link = document.createElement('a');
    link.href = downloadUrl.value;
    link.download = `${props.media.fileName}.${props.media.extension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};

// Watch for media changes
watch(
  () => props.media,
  async (newMedia, oldMedia) => {
    // Reload URL when s3_uploaded step completes
    const oldS3Step = oldMedia?.processingState.steps.find(
      (s) => s.name === 's3_uploaded',
    );
    const newS3Step = newMedia.processingState.steps.find(
      (s) => s.name === 's3_uploaded',
    );

    if (
      oldS3Step?.status !== 'COMPLETED' &&
      newS3Step?.status === 'COMPLETED'
    ) {
      downloadUrl.value = null;
      await loadDownloadUrl();
    } else if (newMedia.mediaId !== oldMedia?.mediaId) {
      // Different media item
      downloadUrl.value = null;
      await loadDownloadUrl();
    }
  },
  { immediate: true },
);

onMounted(async () => {
  await loadDownloadUrl();
});
</script>

<style scoped>
.media-viewer {
  @apply flex items-center justify-center;
}
</style>
