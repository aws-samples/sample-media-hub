<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <Dialog
    v-model:visible="dialogVisible"
    modal
    header="Upload Media"
    :style="{ width: '600px' }"
    :closable="!isUploading"
    :dismissableMask="!isUploading"
  >
    <div class="space-y-6">
      <!-- Description -->
      <div class="text-sm leading-relaxed text-gray-600">
        Upload video files to your pool (max 1 hour per video).
      </div>
      <!-- <div class="text-sm leading-relaxed text-gray-600">
        Upload media files to your pool. Supports videos, images, and audio files.
      </div> -->

      <!-- Upload Area -->
      <div
        class="cursor-pointer rounded-lg border-2 border-dashed border-gray-300 p-12 text-center transition-colors hover:border-blue-400"
        :class="{ 'border-blue-400 bg-blue-50': isDragOver, 'cursor-not-allowed opacity-50': isUploading }"
        @click="triggerFileInput"
        @dragover.prevent="handleDragOver"
        @dragleave.prevent="handleDragLeave"
        @drop.prevent="handleDrop"
      >
        <div class="space-y-4">
          <div
            class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-100"
          >
            <i class="pi pi-upload text-xl text-blue-600"></i>
          </div>

          <div>
            <div class="mb-2 text-lg font-medium text-gray-900">
              Upload Media
            </div>
            <div class="text-sm text-gray-500">
              Drag & drop files or
              <span class="cursor-pointer text-blue-600 underline"
                >browse files</span
              >
            </div>
          </div>

          <div class="text-xs text-gray-400">
            Supported: MP4, MOV, MKV, WEBM, FLV, MPEG, MPG, WMV, 3GP (max 1
            hour)
          </div>
          <!-- <div class="text-xs text-gray-400">Supported: MP4, MOV, AVI, JPG, PNG, GIF, MP3, WAV</div> -->
        </div>
      </div>

      <!-- File Input (Hidden) -->
      <!-- accept="video/*,image/*,audio/*" -->
      <input
        ref="fileInput"
        type="file"
        multiple
        accept="video/*"
        class="hidden"
        @change="handleFileSelect"
      >
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { useToast } from 'primevue/usetoast';
import { computed, ref } from 'vue';
import * as s3Api from '@/api/s3';
import { useMediaStore } from '@/stores/media';

interface Props {
  visible: boolean;
  poolId: string;
}

interface Emits {
  'update:visible': [value: boolean];
  uploaded: [];
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const mediaStore = useMediaStore();
const toast = useToast();

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value),
});

const fileInput = ref<HTMLInputElement>();
const isDragOver = ref(false);
const isUploading = ref(false);

const triggerFileInput = () => {
  if (!isUploading.value) {
    fileInput.value?.click();
  }
};

const handleFileSelect = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  if (target.files) {
    await processFiles(Array.from(target.files));
    // Reset input to allow selecting the same file again
    target.value = '';
  }
};

const handleDragOver = (event: DragEvent) => {
  event.preventDefault();
  if (!isUploading.value) {
    isDragOver.value = true;
  }
};

const handleDragLeave = (event: DragEvent) => {
  event.preventDefault();
  isDragOver.value = false;
};

const handleDrop = async (event: DragEvent) => {
  event.preventDefault();
  isDragOver.value = false;

  if (event.dataTransfer?.files && !isUploading.value) {
    await processFiles(Array.from(event.dataTransfer.files));
  }
};

const processFiles = async (files: File[]) => {
  const validFiles: File[] = [];

  for (const file of files) {
    // video files are only allowed
    if (!file.type.startsWith('video/')) {
      toast.add({
        severity: 'warn',
        summary: 'Invalid File Type',
        detail: `${file.name} is not a video file`,
        life: 5000,
      });
      continue;
    }

    // video duration is limited to 1 hour (1hour = 3600sec)
    const duration = await getVideoDuration(file);
    if (duration > 3600) {
      toast.add({
        severity: 'warn',
        summary: 'Video Too Long',
        detail: `${file.name} exceeds 1 hour limit (${Math.round(duration / 60)} minutes)`,
        life: 5000,
      });
      continue;
    }

    validFiles.push(file);
  }

  if (validFiles.length === 0) return;

  dialogVisible.value = false;
  await uploadFiles(validFiles);
};

const getVideoDuration = (file: File): Promise<number> => {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';

    video.onloadedmetadata = () => {
      window.URL.revokeObjectURL(video.src);
      resolve(video.duration);
    };

    video.onerror = () => {
      window.URL.revokeObjectURL(video.src);
      reject(new Error('Failed to load video metadata'));
    };

    video.src = URL.createObjectURL(file);
  });
};

const uploadFiles = async (files: File[]) => {
  isUploading.value = true;

  await Promise.all(
    files.map(async (file) => {
      try {
        const uploadResponse = await s3Api.getUploadUrl({
          filename: file.name,
          poolId: props.poolId,
          mediaType: file.type,
        });

        mediaStore.addMedia(uploadResponse.mediaItem);

        await s3Api.uploadToS3(uploadResponse.signedUrl, file);
        await s3Api.notifyUploadCompleted(
          props.poolId,
          uploadResponse.mediaItem.mediaId,
        );
      } catch {
        toast.add({
          severity: 'error',
          summary: 'Upload Failed',
          detail: `Failed to upload ${file.name}`,
          life: 5000,
        });
      }
    }),
  );

  isUploading.value = false;
  emit('uploaded');
};
</script>
