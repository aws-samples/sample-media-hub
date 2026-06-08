<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <div
    class="mx-[10%] mb-[2%] min-h-full"
    style="background-color: var(--surface-card)"
  >
    <!-- Header -->
    <div class="pb-6 pt-6">
      <div class="mx-auto">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-xl font-bold sm:text-3xl">Pools</h1>
            <p class="mt-1 text-sm sm:text-base">
              Organize and manage your media collections
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="poolsStore.isLoading && poolsStore.pools.length === 0">
      <div class="mx-auto">
        <div
          class="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2 sm:gap-x-8 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6"
        >
          <Skeleton v-for="i in 8" :key="i" height="200px" class="rounded-lg" />
        </div>
      </div>
    </div>

    <!-- Pools Grid -->
    <div v-else>
      <div
        class="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2 sm:gap-x-8 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6"
      >
        <!-- Create New Pool Card -->
        <Card
          class="pool-card cursor-pointer border-2 border-dashed border-gray-300 transition-all duration-200 hover:border-blue-400 hover:shadow-lg"
          :class="{ 'pointer-events-none opacity-50': isCreating }"
          style="height: 220px"
          @click="handleCreateNewPool"
        >
          <template #content>
            <div class="flex h-full flex-col">
              <div class="mb-3 text-center text-sm font-semibold">
                Create New Pool
              </div>

              <div class="mb-3 flex flex-col gap-1.5">
                <label class="text-xs font-medium">Model</label>
                <Dropdown
                  v-model="selectedModelId"
                  :options="modelOptions"
                  optionLabel="label"
                  optionValue="value"
                  class="w-full"
                  size="small"
                  @click.stop
                />
              </div>

              <div class="mb-3 flex flex-col gap-1.5">
                <label class="text-xs font-medium">Dimension</label>
                <Dropdown
                  v-model="selectedDimension"
                  :options="dimensionOptions"
                  optionLabel="label"
                  optionValue="value"
                  class="w-full"
                  size="small"
                  @click.stop
                />
              </div>

              <Button
                label="Create"
                icon="pi pi-plus"
                :loading="isCreating"
                @click.stop="handleCreateNewPool"
                class="mt-auto w-full"
                size="small"
              />
            </div>
          </template>
        </Card>

        <!-- Existing Pool Cards -->
        <PoolCard
          v-for="pool in poolsStore.pools"
          :key="pool.PK"
          :pool="pool"
          @edit="handleEditPool"
          @delete="handleDeletePool"
        />
      </div>
    </div>

    <!-- Edit Pool Dialog -->
    <EditPoolDialog
      v-model:visible="showEditDialog"
      :pool="selectedPool"
      @updated="handlePoolUpdated"
    />

    <!-- Confirm Dialog -->
    <ConfirmDialog />

    <!-- Toast -->
    <Toast />
  </div>
</template>

<script setup lang="ts">
import {
  type EmbeddingModelId,
  getAllModels,
} from '@media-hub/core/api/bedrock/models';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import EditPoolDialog from '@/components/pools/EditPoolDialog.vue';
import PoolCard from '@/components/pools/PoolCard.vue';
import type { Pool } from '@/stores/pools';
import { usePoolsStore } from '@/stores/pools';

const poolsStore = usePoolsStore();
const router = useRouter();
const confirm = useConfirm();
const toast = useToast();

// Loading states
const isCreating = ref(false);

// Dialog states
const showEditDialog = ref(false);
const selectedPool = ref<Pool | null>(null);

// Embedding model selection
const models = getAllModels();
const selectedModelId = ref<EmbeddingModelId>(
  models[0].modelId as EmbeddingModelId,
); // Default to Nova
const modelOptions = models.map((m) => ({
  label: m.displayName,
  value: m.modelId,
}));

const selectedModel = computed(
  () => models.find((m) => m.modelId === selectedModelId.value) ?? models[0],
);
const dimensionOptions = computed(() =>
  selectedModel.value.availableDimensions.map((d) => ({
    label: `${d}`,
    value: d,
  })),
);
const selectedDimension = ref<number>(3072); // Default to 3072

// Watch model changes to update dimension
watch(selectedModelId, () => {
  const newModel = selectedModel.value;
  if (!newModel.availableDimensions.includes(selectedDimension.value)) {
    selectedDimension.value = newModel.defaultDimension;
  }
});

// Event handlers
const handleCreateNewPool = async () => {
  isCreating.value = true;
  try {
    const newPool = await poolsStore.createPool(
      selectedModelId.value,
      selectedDimension.value,
    );
    if (newPool) {
      await router.push(`/pools/${newPool.PK}?upload=true`);
    }
  } catch (error) {
    console.error('Failed to create pool:', error);
  } finally {
    isCreating.value = false;
  }
};

const handleEditPool = (pool: Pool) => {
  selectedPool.value = pool;
  showEditDialog.value = true;
};

const handleDeletePool = (pool: Pool) => {
  confirm.require({
    message: `Are you sure you want to delete "${pool.poolName}"? This will delete all media in this pool and cannot be undone.`,
    header: 'Delete Pool',
    icon: 'pi pi-exclamation-triangle',
    rejectClass: 'p-button-secondary p-button-outlined',
    rejectLabel: 'Cancel',
    acceptLabel: 'Delete',
    acceptClass: 'p-button-danger',
    accept: () => {
      void (async () => {
        try {
          await poolsStore.deletePool(pool.PK);
        } catch (error) {
          toast.add({
            severity: 'error',
            summary: 'Delete Failed',
            detail:
              error instanceof Error
                ? error.message
                : 'Failed to delete the pool',
            life: 5000,
          });
        }
      })();
    },
  });
};

const handlePoolUpdated = () => {
  showEditDialog.value = false;
  selectedPool.value = null;
};

// Load pools on mount
onMounted(async () => {
  await poolsStore.loadPools();
});
</script>
