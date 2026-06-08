<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <div class="mx-[1%] flex h-screen flex-col">
    <!-- Header -->
    <div class="border-b py-1">
      <div class="flex items-center">
        <div class="flex items-center gap-4">
          <Button icon="pi pi-arrow-left" text @click="router.push('/')" />
          <div>
            <div class="flex items-center gap-2">
              <h1 class="text-lg sm:text-xl lg:text-2xl">
                {{ currentPool?.poolName || 'Loading...' }}
              </h1>
              <Tag
                v-if="currentPool?.embeddingModelId"
                :value="getModelDisplayName(currentPool.embeddingModelId)"
                :severity="currentPool.embeddingModelId.includes('nova') ? 'info' : 'success'"
              />
            </div>
            <p class="text-sm">{{ mediaStore.mediaCount }} files</p>
          </div>
        </div>

        <SearchBar
          v-model:query="searchQuery"
          v-model:image="searchImage"
          v-model:topK="topK"
          v-model:embeddingOption="selectedEmbeddingOption"
          v-model:embeddingScope="selectedEmbeddingScope"
          v-model:imageWeight="imageWeight"
          v-model:embeddingFilter="embeddingFilter"
          :embeddingModelId="currentPool?.embeddingModelId"
          :isSearching="isSearching"
          :resultCount="searchResults.length"
          :availableEmbeddingOptions="availableEmbeddingOptions"
          @submit="handleSearch"
          @reset-filters="resetFilters"
        />
      </div>
    </div>

    <!-- Main Content -->
    <div class="flex flex-1 overflow-hidden">
      <!-- Left Panel Collapsed Indicator -->
      <div
        v-if="!showLeftPanel"
        class="flex w-8 items-center justify-center border-r border-gray-200 bg-gray-50"
      >
        <Button
          icon="pi pi-angle-double-right"
          text
          size="small"
          @click="showLeftPanel = true"
          class="rotate-0 text-gray-600 hover:text-gray-800"
        />
      </div>

      <!-- Left Sidebar - Media List -->
      <div
        v-if="showLeftPanel"
        class="flex w-80 flex-col border-r border-gray-200"
      >
        <!-- Media List Header -->
        <div class="flex items-center justify-between border-b p-3">
          <h2 class="font-medium">Media Files</h2>
          <div class="flex items-center space-x-2">
            <Button
              icon="pi pi-upload"
              label="Upload"
              size="small"
              @click="showUploadDialog = true"
              class="bg-blue-600 hover:bg-blue-700"
            />
            <!-- Panel Toggle Button -->
            <Button
              icon="pi pi-angle-double-left"
              text
              size="small"
              @click="showLeftPanel = false"
              class="rounded border border-gray-300 text-gray-600 hover:text-gray-800"
            />
          </div>
        </div>

        <!-- Media List -->
        <div
          class="flex-1 overflow-y-auto"
          style="max-height: calc(100vh - 14rem)"
        >
          <!-- Loading State -->
          <div v-if="mediaStore.isLoading" class="space-y-3 p-4">
            <Skeleton v-for="i in 5" :key="i" height="60px" class="rounded" />
          </div>

          <!-- Empty State -->
          <div v-else-if="mediaStore.hasNoMedia" class="p-6 text-center">
            <div
              class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100"
            >
              <i class="pi pi-file text-gray-400"></i>
            </div>
            <p class="mb-3 text-sm text-gray-500">No media files yet</p>
            <Button
              label="Upload first file"
              size="small"
              @click="showUploadDialog = true"
            />
          </div>

          <!-- Media Items -->
          <div v-else class="space-y-2 p-2">
            <MediaListItem
              v-for="media in sortedMediaList"
              :key="media.mediaId"
              :media="media"
              :isSelected="selectedMediaId === media.mediaId"
              :isDeleting="deletingMediaIds.has(media.mediaId)"
              @select="handleMediaSelect"
              @delete="handleDeleteMedia"
            />
          </div>
        </div>
      </div>

      <!-- Center Content Area -->
      <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
        <!-- Search Results Display -->
        <div v-if="searchResults.length > 0" class="flex-1 overflow-y-auto">
          <div class="space-y-6 p-4">
            <VideoCard
              v-for="group in groupedResultsWithMedia"
              :key="group.mediaId"
              :media="group.media"
              :poolId="poolId"
              :scenes="group.scenes"
              :startTime="activeVideoTimes[group.mediaId] ?? group.bestMatchStartSec"
              :activeTime="activeVideoTimes[group.mediaId] ?? group.bestMatchStartSec"
              :isSearchMode="true"
              @jump-to-scene="(time: number) => jumpToScene(group.mediaId, time)"
            />
          </div>
        </div>

        <!-- Single Media Viewer -->
        <div
          v-else-if="selectedMedia"
          class="flex h-full flex-1 flex-col overflow-hidden p-4"
        >
          <VideoCard
            :media="selectedMedia"
            :poolId="poolId"
            :startTime="videoStartTime"
            :isSearchMode="false"
            @jump-to-scene="(time: number) => (videoStartTime = time)"
          />
        </div>

        <!-- Default State -->
        <div v-else class="flex flex-1 items-center justify-center">
          <div class="text-center">
            <div
              class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100"
            >
              <i class="pi pi-play text-2xl text-gray-400"></i>
            </div>
            <h3 class="mb-2 text-lg font-medium">
              Select a media file or search
            </h3>
            <p class="text-gray-500">
              Choose a file from the left or use search to find specific scenes
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Upload Dialog Modal -->
    <MediaUploadDialog v-model:visible="showUploadDialog" :poolId="poolId" />
  </div>
</template>

<script setup lang="ts">
import {
  getModelDisplayName,
  NOVA_2_MULTIMODAL_MODEL_ID,
} from '@media-hub/core/api/bedrock/models';
import type {
  EmbeddingOptionSchema,
  EmbeddingScopeSchema,
  MediaEventSchema,
  MediaItemSchema,
  VideoSearchResultSchema,
} from '@media-hub/core/api/schemas';
import { useToast } from 'primevue/usetoast';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { z } from 'zod';
import * as mediaApi from '@/api/media';
import * as searchApi from '@/api/search';
import MediaListItem from '@/components/media/MediaListItem.vue';
import MediaUploadDialog from '@/components/media/MediaUploadDialog.vue';
import VideoCard from '@/components/media/VideoCard.vue';
import SearchBar from '@/components/pools/SearchBar.vue';
import { useMediaEvents } from '@/composables/useMediaEvents';
import { useMediaStore } from '@/stores/media';
import { usePoolsStore } from '@/stores/pools';
import type { SearchImageInput } from '@/utils/searchImage';
import { groupByVideo, mergeConsecutiveScenes } from '@/utils/searchResults';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const poolsStore = usePoolsStore();
const mediaStore = useMediaStore();
const { subscribeToPool } = useMediaEvents();

// Route params
const poolId = computed(() => route.params.poolId as string);

// Current pool
const currentPool = computed(() =>
  poolsStore.pools.find((p) => p.PK === poolId.value),
);

// Dialog states
const showUploadDialog = ref(false);

// Panel visibility
const showLeftPanel = ref(true);

// Media selection
const selectedMediaId = ref<string | null>(null);
const selectedMedia = computed(() =>
  mediaStore.mediaList.find((m) => m.mediaId === selectedMediaId.value),
);

type MediaItem = z.infer<typeof MediaItemSchema>;

const sortedMediaList = computed(() => {
  return [...mediaStore.mediaList].sort((a, b) => {
    const getProgress = (media: MediaItem) => {
      const steps = media.processingState.steps;
      const hasFailed = steps.some((s) => s.status === 'FAILED');
      const allCompleted = steps.every((s) => s.status === 'COMPLETED');
      const firstIncomplete = steps.findIndex((s) => s.status !== 'COMPLETED');

      if (hasFailed) return 1000; // Failed
      if (allCompleted) return 999; // Ready
      if (firstIncomplete === 1) return 998; // Waiting (sqs_waiting)
      if (firstIncomplete === 0) return 997; // Uploading (s3_uploaded)
      return firstIncomplete; // 2=Processing, 3=Finalizing
    };

    return getProgress(a) - getProgress(b);
  });
});

// Search state
const searchQuery = ref('');
const topK = ref(20);
const imageWeight = ref(0.5);
type EmbeddingOption = z.infer<typeof EmbeddingOptionSchema>;
type EmbeddingScope = z.infer<typeof EmbeddingScopeSchema>;
const selectedEmbeddingOption = ref<EmbeddingOption | null>(null);
const selectedEmbeddingScope = ref<EmbeddingScope | null>(null);
const isSearching = ref(false);
const videoStartTime = ref<number | undefined>(undefined);
const searchResults = ref<z.infer<typeof VideoSearchResultSchema>[]>([]);
const embeddingFilter = ref<string | null>(null);

// Image query state (managed by SearchBar; the parent only owns the s3Key handle)
const searchImage = ref<SearchImageInput | null>(null);

// Video playback control for search results
const activeVideoTimes = ref<Record<string, number>>({});

const jumpToScene = (mediaId: string, startSec: number) => {
  activeVideoTimes.value = { ...activeVideoTimes.value, [mediaId]: startSec };
};

const availableEmbeddingOptions = computed(() => {
  const options = new Set<string>();
  searchResults.value.forEach((result) => {
    const metadata = result.embeddingMetadata as Record<string, unknown>;
    const opt = metadata?.embeddingOption;
    if (typeof opt === 'string') options.add(opt);
  });
  return Array.from(options).sort();
});

const filteredSearchResults = computed(() => {
  if (!embeddingFilter.value) return searchResults.value;
  return searchResults.value.filter((result) => {
    const metadata = result.embeddingMetadata as Record<string, unknown>;
    return metadata?.embeddingOption === embeddingFilter.value;
  });
});

const groupedResults = computed(() => {
  if (filteredSearchResults.value.length === 0) return [];
  const merged = mergeConsecutiveScenes(filteredSearchResults.value);
  return groupByVideo(merged);
});

const groupedResultsWithMedia = computed(() =>
  groupedResults.value.flatMap((group) => {
    const media = mediaStore.mediaList.find((m) => m.mediaId === group.mediaId);
    return media ? [{ ...group, media }] : [];
  }),
);

const resetFilters = () => {
  selectedEmbeddingOption.value = null;
  selectedEmbeddingScope.value = null;
  topK.value = 20;
  imageWeight.value = 0.5;
  searchImage.value = null;
};

const handleMediaSelect = (mediaId: string) => {
  selectedMediaId.value = mediaId;
  // Clear search results when selecting a specific media
  searchResults.value = [];
  videoStartTime.value = undefined;
  searchImage.value = null;
};

const deletingMediaIds = ref<Set<string>>(new Set());
const handleDeleteMedia = async (mediaId: string) => {
  if (deletingMediaIds.value.has(mediaId)) return;
  deletingMediaIds.value.add(mediaId);
  try {
    await mediaApi.deleteMedia(poolId.value, mediaId);
  } catch (error) {
    console.error('Delete failed:', error);
    toast.add({
      severity: 'error',
      summary: 'Delete failed',
      detail: 'Failed to delete media',
      life: 3000,
    });
  } finally {
    deletingMediaIds.value.delete(mediaId);
  }
};

const validatePool = async (poolId: string): Promise<boolean> => {
  let pool = poolsStore.pools.find((p) => p.PK === poolId);

  if (!pool) {
    await poolsStore.loadPools();
    pool = poolsStore.pools.find((p) => p.PK === poolId);

    if (!pool) {
      toast.add({
        severity: 'error',
        summary: 'Pool Not Found',
        detail: `Pool ${poolId} does not exist`,
        life: 5000,
      });
      void router.push('/');
      return false;
    }
  }

  return true;
};

const handleSearch = async () => {
  if (!searchQuery.value.trim() && !searchImage.value) return;
  if (!currentPool.value) {
    toast.add({
      severity: 'error',
      summary: 'Search Error',
      detail: 'Pool not loaded',
      life: 3000,
    });
    return;
  }

  isSearching.value = true;

  try {
    const isNova =
      currentPool.value.embeddingModelId === NOVA_2_MULTIMODAL_MODEL_ID;
    const trimmedQuery = searchQuery.value.trim();
    const response = await searchApi.searchVideos({
      query: trimmedQuery || undefined,
      image: searchImage.value ?? undefined,
      topK: topK.value,
      poolId: poolId.value,
      embeddingOption: selectedEmbeddingOption.value || undefined,
      embeddingScope: selectedEmbeddingScope.value || undefined,
      imageWeight:
        isNova && trimmedQuery && searchImage.value
          ? imageWeight.value
          : undefined,
    });

    searchResults.value = response.results;
    console.log(
      'Search results embeddingMetadata:',
      response.results.map((r) => r.embeddingMetadata),
    );
    // Clear single media selection when showing search results
    selectedMediaId.value = null;
    videoStartTime.value = undefined;
    embeddingFilter.value = null;
  } catch (error) {
    console.error('Search error:', error);
    searchResults.value = [];
    toast.add({
      severity: 'error',
      summary: 'Search Failed',
      detail:
        error instanceof Error
          ? error.message
          : 'An error occurred during search',
      life: 5000,
    });
  } finally {
    isSearching.value = false;
  }
};

// Load data on mount and when poolId changes
onMounted(async () => {
  console.log('PoolDetailPage mounted, poolId:', poolId.value);

  if (!(await validatePool(poolId.value))) {
    return;
  }

  console.log('Loading media for pool:', poolId.value);
  await mediaStore.loadMedia(poolId.value);

  // Show error toast if loading failed
  if (mediaStore.error) {
    toast.add({
      severity: 'error',
      summary: 'Failed to Load Media',
      detail: mediaStore.error,
      life: 5000,
    });
  }

  // Connect to AppSync Events for real-time updates
  await subscribeToPool(
    poolId.value,
    (event: z.infer<typeof MediaEventSchema>) => {
      const mediaId = event.subject.match(/media\/([^/]+)/)?.[1];
      if (!mediaId) return;

      if (event.type === 'media.deletion.completed') {
        mediaStore.removeMedia(mediaId);
        if (selectedMediaId.value === mediaId) {
          selectedMediaId.value = null;
        }
      } else {
        mediaStore.updateMediaStatus(
          mediaId,
          event.data.processingState,
          event.data.updatedAt,
          event.data.metadata,
        );
      }
    },
  );

  // Check for upload query parameter
  if (route.query.upload === 'true') {
    console.log('Upload query parameter detected');
    showUploadDialog.value = true;
    // Remove query parameter from URL
    await router.replace({ path: route.path });

    // Create vector index for new pool
    try {
      console.log('Creating vector index for pool:', poolId.value);
      const { createVectorIndex } = await import('@/api/s3vectors');
      await createVectorIndex(poolId.value);
      console.log('Vector index created successfully');
    } catch (error) {
      console.error('Failed to create vector index:', error);
      // Don't block the UI if vector index creation fails
    }
  }
});

watch(poolId, async (newPoolId) => {
  if (!newPoolId) return;

  if (!(await validatePool(newPoolId))) {
    return;
  }

  await mediaStore.loadMedia(newPoolId);
  selectedMediaId.value = null;
  searchImage.value = null;
  searchQuery.value = '';
  searchResults.value = [];
});
</script>
