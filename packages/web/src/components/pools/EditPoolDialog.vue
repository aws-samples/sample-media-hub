<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <Dialog
    v-model:visible="dialogVisible"
    modal
    header="Edit Pool"
    :style="{ width: '450px' }"
    @show="loadPoolData"
    @hide="resetForm"
  >
    <form @submit.prevent="handleSubmit" class="space-y-4">
      <!-- Pool Name -->
      <div>
        <label
          for="poolName"
          class="mb-2 block text-sm font-medium text-gray-700"
        >
          Pool Name
        </label>
        <InputText
          id="poolName"
          v-model="form.poolName"
          placeholder="Enter pool name"
          class="w-full"
          :class="{ 'p-invalid': errors.poolName }"
          autofocus
        />
        <small v-if="errors.poolName" class="p-error"
          >{{ errors.poolName }}</small
        >
      </div>

      <!-- Thumbnail Options -->
      <div>
        <label class="mb-2 block text-sm font-medium text-gray-700">
          Thumbnail
        </label>
        <div class="flex space-x-2">
          <!-- Emoji Option -->
          <Button
            type="button"
            :class="{ 'p-button-outlined': thumbnailType !== 'emoji' }"
            @click="thumbnailType = 'emoji'"
            size="small"
          >
            😀 Emoji
          </Button>

          <!-- Color Option -->
          <Button
            type="button"
            :class="{ 'p-button-outlined': thumbnailType !== 'color' }"
            @click="thumbnailType = 'color'"
            size="small"
          >
            🎨 Color
          </Button>

          <!-- None Option -->
          <Button
            type="button"
            :class="{ 'p-button-outlined': thumbnailType !== 'none' }"
            @click="thumbnailType = 'none'"
            size="small"
          >
            None
          </Button>
        </div>

        <!-- Emoji Input -->
        <div v-if="thumbnailType === 'emoji'" class="mt-2">
          <InputText
            v-model="form.emoji"
            placeholder="Enter emoji (e.g., 📁, 🎬, 📸)"
            class="w-full"
          />
        </div>

        <!-- Color Input -->
        <div v-if="thumbnailType === 'color'" class="mt-2">
          <div class="flex space-x-2">
            <div
              v-for="color in predefinedColors"
              :key="color"
              class="h-8 w-8 cursor-pointer rounded-full border-2 transition-all"
              :class="{
                'scale-110 border-gray-400': form.backgroundColor === color,
                'border-gray-200': form.backgroundColor !== color,
              }"
              :style="{ backgroundColor: color }"
              @click="form.backgroundColor = color"
            />
          </div>
        </div>
      </div>
    </form>

    <template #footer>
      <div class="flex justify-end space-x-2">
        <Button
          label="Cancel"
          text
          @click="dialogVisible = false"
          :disabled="isSubmitting"
        />
        <Button
          label="Update Pool"
          @click="handleSubmit"
          :loading="isSubmitting"
        />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { useToast } from 'primevue/usetoast';
import { computed, ref, watch } from 'vue';
import type { Pool, UpdatePoolRequest } from '@/stores/pools';
import { usePoolsStore } from '@/stores/pools';

interface Props {
  visible: boolean;
  pool: Pool | null;
}

interface Emits {
  'update:visible': [value: boolean];
  updated: [];
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const poolsStore = usePoolsStore();
const toast = useToast();

// Dialog visibility
const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value),
});

// Form state
const form = ref({
  poolName: '',
  emoji: '',
  backgroundColor: '#3B82F6',
});

const thumbnailType = ref<'emoji' | 'color' | 'none'>('none');
const isSubmitting = ref(false);
const errors = ref<Record<string, string>>({});

// Predefined colors
const predefinedColors = [
  '#3B82F6', // Blue
  '#10B981', // Green
  '#F59E0B', // Yellow
  '#EF4444', // Red
  '#8B5CF6', // Purple
  '#F97316', // Orange
  '#06B6D4', // Cyan
  '#84CC16', // Lime
];

// Load pool data when dialog opens
const loadPoolData = () => {
  if (!props.pool) return;

  form.value.poolName = props.pool.poolName || '';

  // Load thumbnail data
  if (props.pool.thumbnail?.emoji) {
    thumbnailType.value = 'emoji';
    form.value.emoji = props.pool.thumbnail.emoji;
  } else if (props.pool.thumbnail?.backgroundColor) {
    thumbnailType.value = 'color';
    form.value.backgroundColor = props.pool.thumbnail.backgroundColor;
  } else {
    thumbnailType.value = 'none';
  }
};

// Validation
const validateForm = () => {
  errors.value = {};

  if (!form.value.poolName.trim()) {
    errors.value.poolName = 'Pool name is required';
  } else if (form.value.poolName.length > 100) {
    errors.value.poolName = 'Pool name must be less than 100 characters';
  }

  return Object.keys(errors.value).length === 0;
};

// Form submission
const handleSubmit = async () => {
  if (!props.pool || !validateForm()) return;

  isSubmitting.value = true;

  try {
    const updateData: UpdatePoolRequest = {
      poolName: form.value.poolName.trim(),
    };

    // Add thumbnail if specified
    if (thumbnailType.value === 'emoji' && form.value.emoji) {
      updateData.thumbnail = { emoji: form.value.emoji };
    } else if (thumbnailType.value === 'color' && form.value.backgroundColor) {
      updateData.thumbnail = { backgroundColor: form.value.backgroundColor };
    } else {
      updateData.thumbnail = undefined;
    }

    const result = await poolsStore.updatePool(props.pool.PK, updateData);

    if (result) {
      toast.add({
        severity: 'success',
        summary: 'Success',
        detail: 'Pool updated successfully',
        life: 3000,
      });
      emit('updated');
      resetForm();
    } else {
      throw new Error('Failed to update pool');
    }
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: 'Error',
      detail: error instanceof Error ? error.message : 'Failed to update pool',
      life: 5000,
    });
  } finally {
    isSubmitting.value = false;
  }
};

// Reset form
const resetForm = () => {
  form.value = {
    poolName: '',
    emoji: '',
    backgroundColor: '#3B82F6',
  };
  thumbnailType.value = 'none';
  errors.value = {};
  isSubmitting.value = false;
};

// Clear errors when form changes
watch(
  () => form.value.poolName,
  () => {
    if (errors.value.poolName) {
      delete errors.value.poolName;
    }
  },
);
</script>
