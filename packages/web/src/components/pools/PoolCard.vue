<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <Card
    class="pool-card cursor-pointer border border-gray-200 transition-all duration-200 hover:scale-105 hover:!border-blue-500 hover:shadow-lg"
    @click="handleCardClick"
  >
    <!-- Thumbnail -->
    <template #header>
      <div
        class="pool-thumbnail flex h-24 items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100"
      >
        <div v-if="pool.thumbnail?.emoji" class="text-4xl">
          {{ pool.thumbnail.emoji }}
        </div>
        <div
          v-else-if="pool.thumbnail?.backgroundColor"
          class="flex h-16 w-16 items-center justify-center rounded-full"
          :style="{ backgroundColor: pool.thumbnail.backgroundColor }"
        >
          <i class="pi pi-folder text-2xl text-white"></i>
        </div>
        <div
          v-else
          class="flex h-16 w-16 items-center justify-center rounded-full bg-blue-200"
        >
          <i class="pi pi-folder text-2xl text-blue-600"></i>
        </div>
      </div>
    </template>

    <!-- Content -->
    <template #content>
      <div class="p-4">
        <div class="mb-2 flex items-center gap-2">
          <h3 class="truncate font-semibold">
            {{ pool.poolName || 'Untitled Pool' }}
          </h3>
          <Tag
            v-if="pool.embeddingModelId"
            :value="getModelDisplayName(pool.embeddingModelId)"
            :severity="pool.embeddingModelId.includes('nova') ? 'info' : 'success'"
            class="text-xs"
          />
        </div>

        <!-- Metadata -->
        <div class="flex items-center justify-between text-sm text-gray-500">
          <span>{{ formatDate(pool.createdAt) }}</span>
          <div class="flex items-center space-x-2">
            <!-- Menu button -->
            <Button
              icon="pi pi-ellipsis-v"
              text
              rounded
              size="small"
              @click.stop="toggleMenu"
              class="text-gray-400 hover:text-gray-600"
            />
            <Menu ref="menu" :model="menuItems" :popup="true" />
          </div>
        </div>
      </div>
    </template>
  </Card>
</template>

<script setup lang="ts">
import { getModelDisplayName } from '@media-hub/core/api/bedrock/models';
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import type { Pool } from '@/stores/pools';

interface Props {
  pool: Pool;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  edit: [pool: Pool];
  delete: [pool: Pool];
}>();

const router = useRouter();
const menu = ref();

const menuItems = ref([
  {
    label: 'Edit',
    icon: 'pi pi-pencil',
    command: () => emit('edit', props.pool),
  },
  {
    label: 'Delete',
    icon: 'pi pi-trash',
    command: () => emit('delete', props.pool),
  },
]);

const toggleMenu = (event: Event) => {
  menu.value.toggle(event);
};

const handleCardClick = async () => {
  await router.push(`/pools/${props.pool.PK}`);
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date
    .toLocaleDateString('ja-JP', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    .replace(/\//g, '/');
};
</script>

<style scoped>
.pool-card {
  @apply overflow-hidden rounded-lg border border-gray-200;
  height: 220px;
}

.pool-card:hover {
  @apply border-gray-300;
}

.pool-thumbnail {
  @apply relative;
}
</style>
