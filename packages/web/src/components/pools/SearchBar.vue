<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <div class="mx-auto w-1/2">
    <div class="flex gap-2 items-stretch">
      <InputText
        :modelValue="query"
        placeholder="Search for scenes, objects, actions..."
        class="flex-1"
        @update:modelValue="
          (v: string | undefined) => $emit('update:query', v ?? '')
        "
        @keyup.enter="$emit('submit')"
      />
      <input
        ref="imageFileInput"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        class="hidden"
        @change="onImageFileChange"
      >
      <Button
        icon="pi pi-image"
        :outlined="!image"
        :severity="image ? 'info' : undefined"
        :loading="isPreparingImage"
        :disabled="isPreparingImage"
        @click="imageFileInput?.click()"
      />
      <Button
        icon="pi pi-filter"
        outlined
        @click="(e) => filterPanel?.toggle(e)"
        :badge="filterCount > 0 ? String(filterCount) : undefined"
        badgeClass="p-badge-info"
      />
      <Button
        icon="pi pi-search"
        @click="$emit('submit')"
        :loading="isSearching"
        :disabled="!canSubmit || isPreparingImage"
      />
      <span
        v-if="resultCount > 0"
        class="flex items-center text-sm text-gray-600 whitespace-nowrap"
      >
        {{ resultCount }}
        result{{ resultCount !== 1 ? 's' : '' }}
        found
      </span>
    </div>

    <div
      v-if="image && imagePreviewUrl"
      class="mt-2 flex items-center gap-2 rounded border border-gray-200 bg-gray-50 p-2"
    >
      <img
        :src="imagePreviewUrl"
        alt="Search query preview"
        class="h-12 w-12 rounded object-cover"
      >
      <div class="flex flex-col text-xs text-gray-600">
        <span class="font-medium text-gray-700">Image query attached</span>
        <span>{{ image.format.toUpperCase() }}</span>
      </div>
      <Button
        icon="pi pi-times"
        text
        size="small"
        class="ml-auto"
        @click="clearImage"
      />
    </div>

    <OverlayPanel ref="filterPanel" appendTo="self">
      <div class="flex flex-col gap-3">
        <div class="flex gap-3">
          <div
            v-if="embeddingOptionOptions.length > 0"
            class="flex flex-col gap-1"
          >
            <label class="text-xs text-gray-600">Embedding Type</label>
            <Dropdown
              :modelValue="forcedEmbeddingOption ?? embeddingOption"
              :options="embeddingOptionOptions"
              optionLabel="label"
              optionValue="value"
              :placeholder="forcedEmbeddingOption ? undefined : 'All types'"
              class="w-40"
              :showClear="forcedEmbeddingOption === null"
              :disabled="forcedEmbeddingOption !== null"
              @update:modelValue="
                (v: EmbeddingOption | null) =>
                  $emit('update:embeddingOption', v ?? null)
              "
            />
            <p v-if="forcedEmbeddingOption" class="text-[11px] text-gray-500">
              Marengo
              {{ forcedEmbeddingOption === 'fused' ? 'text + image' : 'image' }}
              queries always run against the
              <code>{{ forcedEmbeddingOption }}</code>
              vector space.
            </p>
          </div>

          <div
            v-if="embeddingScopeOptions.length > 0"
            class="flex flex-col gap-1"
          >
            <label class="text-xs text-gray-600">Scope</label>
            <Dropdown
              :modelValue="embeddingScope"
              :options="embeddingScopeOptions"
              optionLabel="label"
              optionValue="value"
              placeholder="All scopes"
              class="w-40"
              showClear
              @update:modelValue="
                (v: EmbeddingScope | null) =>
                  $emit('update:embeddingScope', v ?? null)
              "
            />
          </div>

          <div class="flex flex-col gap-1">
            <label class="text-xs text-gray-600">Max Results</label>
            <InputNumber
              :modelValue="topK"
              :min="1"
              :max="100"
              :useGrouping="false"
              showButtons
              class="w-20"
              @update:modelValue="
                (v: number | null) => $emit('update:topK', v ?? 1)
              "
            />
          </div>
        </div>

        <div v-if="showImageWeightSlider" class="flex flex-col gap-1">
          <label class="text-xs text-gray-600">
            Image weight (Nova fusion): {{ imageWeight.toFixed(2) }}
          </label>
          <Slider
            :modelValue="imageWeight"
            :min="0"
            :max="1"
            :step="0.05"
            @update:modelValue="
              (v: number | number[]) =>
                $emit('update:imageWeight', typeof v === 'number' ? v : 0.5)
            "
          />
          <p class="text-[11px] text-gray-500">
            0 = text only, 1 = image only. Used only when both text and image
            are provided to a Nova pool.
          </p>
        </div>

        <Button
          label="Reset to Default"
          icon="pi pi-refresh"
          size="small"
          outlined
          @click="$emit('reset-filters')"
          class="w-full"
        />
      </div>
    </OverlayPanel>

    <!-- Embedding Option Filter (post-search) -->
    <div
      v-if="resultCount > 0 && availableEmbeddingOptions.length > 0"
      class="mt-2 flex gap-2 justify-center"
    >
      <Button
        label="All"
        :outlined="embeddingFilter !== null"
        size="small"
        @click="$emit('update:embeddingFilter', null)"
      />
      <Button
        v-for="option in availableEmbeddingOptions"
        :key="option"
        :label="formatEmbeddingOption(option)"
        :outlined="embeddingFilter !== option"
        size="small"
        @click="$emit('update:embeddingFilter', option)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  getModelConfig,
  isValidModelId,
  MARENGO_3_0_MODEL_ID,
  NOVA_2_MULTIMODAL_MODEL_ID,
} from '@media-hub/core/api/bedrock/models';
import type {
  EmbeddingOptionSchema,
  EmbeddingScopeSchema,
} from '@media-hub/core/api/schemas';
import OverlayPanel from 'primevue/overlaypanel';
import { useToast } from 'primevue/usetoast';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { z } from 'zod';
import { type SearchImageInput, uploadSearchImage } from '@/utils/searchImage';

type EmbeddingOption = z.infer<typeof EmbeddingOptionSchema>;
type EmbeddingScope = z.infer<typeof EmbeddingScopeSchema>;

const props = defineProps<{
  query: string;
  image: SearchImageInput | null;
  topK: number;
  embeddingOption: EmbeddingOption | null;
  embeddingScope: EmbeddingScope | null;
  imageWeight: number;
  embeddingFilter: string | null;
  embeddingModelId: string | undefined;
  isSearching: boolean;
  resultCount: number;
  availableEmbeddingOptions: string[];
}>();

const emit = defineEmits<{
  (e: 'update:query', v: string): void;
  (e: 'update:image', v: SearchImageInput | null): void;
  (e: 'update:topK', v: number): void;
  (e: 'update:embeddingOption', v: EmbeddingOption | null): void;
  (e: 'update:embeddingScope', v: EmbeddingScope | null): void;
  (e: 'update:imageWeight', v: number): void;
  (e: 'update:embeddingFilter', v: string | null): void;
  (e: 'submit'): void;
  (e: 'reset-filters'): void;
}>();

const toast = useToast();
const filterPanel = ref<InstanceType<typeof OverlayPanel>>();
const imageFileInput = ref<HTMLInputElement | null>(null);
const imagePreviewUrl = ref<string | null>(null);
const isPreparingImage = ref(false);
let alive = true;

const canSubmit = computed(() => Boolean(props.query.trim() || props.image));

const showImageWeightSlider = computed(
  () =>
    props.embeddingModelId === NOVA_2_MULTIMODAL_MODEL_ID &&
    Boolean(props.query.trim()) &&
    Boolean(props.image),
);

const embeddingOptionOptions = computed(() => {
  const modelId = props.embeddingModelId;
  if (!modelId || !isValidModelId(modelId)) return [];
  const modelConfig = getModelConfig(modelId);
  // Use filterableEmbeddingOptions (includes 'fused' for Marengo) so the user
  // can manually filter against the fused space too. Falls back to the
  // indexer-side list for older configs.
  const options =
    modelConfig.filterableEmbeddingOptions ?? modelConfig.embeddingOptions;
  if (!options) return [];
  return options.map((opt) => ({
    label: formatEmbeddingOption(opt),
    value: opt,
  }));
});

// When the server will force a specific embeddingOption (Marengo + image),
// reflect that in the UI: show the forced value and disable the dropdown.
// Mirrors `resolveMarengoEmbeddingOption` in functions/api/src/search/index.ts.
const forcedEmbeddingOption = computed<EmbeddingOption | null>(() => {
  if (props.embeddingModelId !== MARENGO_3_0_MODEL_ID) return null;
  if (!props.image) return null;
  return props.query.trim() ? 'fused' : 'visual';
});

const embeddingScopeOptions = computed(() => {
  const modelId = props.embeddingModelId;
  if (!modelId || !isValidModelId(modelId)) return [];
  const modelConfig = getModelConfig(modelId);
  if (!modelConfig.embeddingScopes) return [];
  const scopeLabels: Record<string, string> = {
    clip: 'Clip',
    asset: 'Asset (Entire video)',
  };
  return modelConfig.embeddingScopes.map((scope) => ({
    label: scopeLabels[scope] || scope.charAt(0).toUpperCase() + scope.slice(1),
    value: scope,
  }));
});

const filterCount = computed(() => {
  let count = 0;
  if (props.embeddingOption) count++;
  if (props.embeddingScope) count++;
  if (props.topK !== 20) count++;
  return count;
});

const formatEmbeddingOption = (option: string) => {
  const labels: Record<string, string> = {
    visual: 'Visual',
    audio: 'Audio',
    transcription: 'Transcription',
    fused: 'Fused (text + image)',
  };
  return labels[option] || option;
};

const onImageFileChange = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  isPreparingImage.value = true;
  try {
    const prepared = await uploadSearchImage(file);
    if (!alive) return;
    if (imagePreviewUrl.value) {
      URL.revokeObjectURL(imagePreviewUrl.value);
    }
    imagePreviewUrl.value = URL.createObjectURL(file);
    emit('update:image', prepared);
  } catch (error) {
    if (!alive) return;
    console.error('Failed to upload search image:', error);
    toast.add({
      severity: 'error',
      summary: 'Image upload failed',
      detail:
        error instanceof Error ? error.message : 'Could not upload the image',
      life: 5000,
    });
  } finally {
    if (alive) isPreparingImage.value = false;
  }
};

const clearImage = () => {
  emit('update:image', null);
};

// Revoke preview URL when the parent clears `image` (e.g. after pool change),
// not just when the user clicks the × button.
watch(
  () => props.image,
  (next) => {
    if (next === null && imagePreviewUrl.value) {
      URL.revokeObjectURL(imagePreviewUrl.value);
      imagePreviewUrl.value = null;
    }
  },
);

onBeforeUnmount(() => {
  alive = false;
  if (imagePreviewUrl.value) {
    URL.revokeObjectURL(imagePreviewUrl.value);
  }
});
</script>
