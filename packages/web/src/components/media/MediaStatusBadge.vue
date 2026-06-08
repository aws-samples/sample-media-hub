<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <span
    class="inline-flex items-center rounded-full px-2 py-1 text-xs font-medium whitespace-nowrap"
    :class="getStatusClass()"
  >
    <i v-if="isProcessing" class="pi pi-spin pi-spinner mr-1"></i>
    <i v-else-if="isCompleted" class="pi pi-check mr-1"></i>
    <i v-else-if="hasError" class="pi pi-times mr-1"></i>
    {{ getStatusText() }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { MediaItem } from '@/stores/media';

interface Props {
  media: MediaItem;
  size?: 'small' | 'large';
}

const props = withDefaults(defineProps<Props>(), {
  size: 'small',
});

const isProcessing = computed(() => {
  const { steps } = props.media.processingState;
  const allCompleted = steps.every((s) => s.status === 'COMPLETED');
  const hasFailed = steps.some((s) => s.status === 'FAILED');
  return !allCompleted && !hasFailed;
});

const isCompleted = computed(() =>
  props.media.processingState.steps.every((s) => s.status === 'COMPLETED'),
);

const hasError = computed(() =>
  props.media.processingState.steps.some((s) => s.status === 'FAILED'),
);

const getStatusText = () => {
  const { steps, attemptCount } = props.media.processingState;

  const failedStep = steps.find((s) => s.status === 'FAILED');
  if (failedStep) {
    return 'Process Failed';
  }

  const completedCount = steps.filter((s) => s.status === 'COMPLETED').length;
  const totalCount = steps.length;

  if (completedCount === totalCount) {
    return 'Ready';
  }

  const stepNames: Record<string, string> = {
    s3_uploaded: 'Uploading',
    sqs_waiting: `Waiting, count ${attemptCount}`,
    embeddings_stored: 'Processing',
    metadata_generated: 'Finalizing',
  };

  const currentStep = steps.find((s) => s.status === 'PENDING');
  if (currentStep) {
    return stepNames[currentStep.name] || 'Processing';
  }

  return `Processing ${completedCount}/${totalCount}`;
};

const getStatusClass = () => {
  const { steps } = props.media.processingState;

  if (steps.some((s) => s.status === 'FAILED')) {
    return 'bg-red-100 text-red-800';
  }

  if (steps.every((s) => s.status === 'COMPLETED')) {
    return 'bg-green-100 text-green-800';
  }

  // Find the first PENDING step
  const currentStep = steps.find((s) => s.status === 'PENDING');
  if (currentStep) {
    const stepColors: Record<string, string> = {
      s3_uploaded: 'bg-purple-100 text-purple-700',
      sqs_waiting: 'bg-gray-200 text-gray-700',
      embeddings_stored: 'bg-yellow-100 text-yellow-700',
      metadata_generated: 'bg-blue-100 text-blue-700',
    };
    return stepColors[currentStep.name] || 'bg-gray-100 text-gray-800';
  }

  return 'bg-gray-100 text-gray-800';
};
</script>
