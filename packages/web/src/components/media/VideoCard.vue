<!-- Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. -->
<!-- SPDX-License-Identifier: MIT-0 -->

<template>
  <div
    class="w-full rounded-lg border p-4 shadow-sm"
    :class="{ 'flex flex-col': !isSearchMode }"
    :style="!isSearchMode ? { height: 'calc(100% - 6rem)' } : {}"
  >
    <!-- Main Content: Side by Side -->
    <div
      class="flex min-w-0 items-start gap-4"
      :class="{ 'min-h-0 flex-1': !isSearchMode }"
    >
      <!-- Left: Video Player -->
      <div
        class="flex min-w-0 flex-[6] flex-col"
        :class="{ 'h-full': !isSearchMode }"
        ref="leftContainer"
      >
        <!-- Video Title -->
        <div class="mb-3 min-w-0">
          <h3 class="flex items-center gap-2 truncate font-medium">
            <i class="pi pi-video flex-shrink-0"></i>
            <span class="truncate">{{ media.fileName }}</span>
          </h3>
          <p v-if="scenes && scenes.length > 0" class="text-sm text-gray-600">
            {{ scenes.length }}
            scene(s) found
          </p>
        </div>

        <!-- Scene Buttons (Search mode only) -->
        <div v-if="scenes && scenes.length > 0" class="mb-4">
          <p class="mb-2 text-sm font-medium">Scenes:</p>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              v-for="scene in scenes"
              :key="`${scene.mediaId}-${scene.startSec}`"
              @click="$emit('jump-to-scene', scene.startSec)"
              class="rounded-lg border px-3 py-2 text-left text-sm transition-all"
              :class="
                activeTime === scene.startSec
                  ? 'border-primary bg-primary text-primary-contrast shadow-sm'
                  : 'hover:border-primary-200 dark:hover:border-primary-800 hover:shadow-sm'
              "
            >
              <div class="flex items-center gap-2">
                <i class="pi pi-clock text-xs"></i>
                <span class="font-medium"
                  >{{ formatTime(scene.startSec) }}
                  - {{ formatTime(scene.endSec) }}</span
                >
              </div>
              <div class="mt-1 text-xs opacity-75">
                <span>{{ ((1 - scene.distance) * 100).toFixed(0) }}%</span>
              </div>
            </button>
          </div>
        </div>

        <!-- Video Player -->
        <div class="aspect-video overflow-hidden rounded-lg">
          <MediaViewer
            :media="media"
            :poolId="poolId"
            :startTime="startTime"
            class="h-full w-full"
          />
        </div>
      </div>

      <!-- Right: Metadata -->
      <div
        class="flex min-h-0 min-w-0 flex-[4] flex-col overflow-hidden border-l pl-4"
        :class="{ 'h-full': !isSearchMode }"
        :style="isSearchMode ? { height: leftHeight } : {}"
      >
        <!-- Tab Navigation -->
        <div class="mb-3 flex flex-shrink-0 gap-2 border-b">
          <button
            type="button"
            @click="activeTab = 'overview'"
            class="px-4 py-2 text-sm font-medium transition-colors"
            :class="activeTab === 'overview' ? 'border-primary text-primary border-b-2' : 'hover:text-gray-500'"
          >
            Overview
          </button>
          <button
            type="button"
            @click="activeTab = 'timeline'"
            class="px-4 py-2 text-sm font-medium transition-colors"
            :class="activeTab === 'timeline' ? 'border-primary text-primary border-b-2' : 'hover:text-gray-500'"
          >
            Timeline
          </button>
          <button
            type="button"
            @click="activeTab = 'quiz'"
            class="px-4 py-2 text-sm font-medium transition-colors"
            :class="activeTab === 'quiz' ? 'border-primary text-primary border-b-2' : 'hover:text-gray-500'"
          >
            Quiz
          </button>
          <button
            type="button"
            @click="activeTab = 'ask'"
            class="px-4 py-2 text-sm font-medium transition-colors"
            :class="activeTab === 'ask' ? 'border-primary text-primary border-b-2' : 'hover:text-gray-500'"
          >
            Ask AI
          </button>
        </div>

        <!-- Tab Content -->
        <div class="min-h-0 flex-1 overflow-y-auto">
          <!-- Overview Tab -->
          <template v-if="activeTab === 'overview'">
            <div v-if="metadata?.overview" class="space-y-3">
              <div>
                <h4 class="mb-1 text-sm font-semibold">Summary</h4>
                <p class="text-sm">{{ metadata.overview.summary }}</p>
              </div>
              <div v-if="metadata.overview.keywords?.length">
                <h4 class="mb-1 text-sm font-semibold">Keywords</h4>
                <div class="flex flex-wrap gap-1">
                  <Tag
                    v-for="keyword in metadata.overview.keywords"
                    :key="keyword"
                    :value="keyword"
                    severity="info"
                    size="small"
                  />
                </div>
              </div>
              <div v-if="metadata.overview.language">
                <h4 class="mb-1 text-sm font-semibold">Language</h4>
                <p class="text-sm">{{ metadata.overview.language }}</p>
              </div>
            </div>
            <div
              v-else
              class="flex h-full items-center justify-center text-center"
            >
              <div>
                <i class="pi pi-info-circle mb-2 text-2xl"></i>
                <p class="text-sm">Overview not available</p>
              </div>
            </div>
          </template>

          <!-- Timeline Tab -->
          <template v-else-if="activeTab === 'timeline'">
            <div v-if="metadata?.timeline" class="space-y-2">
              <button
                type="button"
                v-for="(chapter, index) in metadata.timeline"
                :key="index"
                @click="$emit('jump-to-scene', chapter.startSec)"
                class="hover:border-primary-200 w-full rounded-lg border p-3 text-left transition-all hover:shadow-sm"
              >
                <div class="mb-1 flex items-center gap-2">
                  <i class="pi pi-play-circle text-xs"></i>
                  <span class="text-sm font-medium"
                    >{{ formatTime(chapter.startSec) }}
                    - {{ formatTime(chapter.endSec) }}</span
                  >
                </div>
                <p class="mb-1 text-sm font-semibold">{{ chapter.title }}</p>
                <p class="text-xs">{{ chapter.summary }}</p>
                <div
                  v-if="chapter.keywords?.length"
                  class="mt-2 flex flex-wrap gap-1"
                >
                  <Tag
                    v-for="keyword in chapter.keywords"
                    :key="keyword"
                    :value="keyword"
                    size="small"
                  />
                </div>
              </button>
            </div>
            <div
              v-else
              class="flex h-full items-center justify-center text-center"
            >
              <div>
                <i class="pi pi-info-circle mb-2 text-2xl"></i>
                <p class="text-sm">Timeline not available</p>
              </div>
            </div>
          </template>

          <!-- Quiz Tab -->
          <template v-else-if="activeTab === 'quiz'">
            <div v-if="metadata?.quiz?.questions?.length" class="space-y-4">
              <div
                v-for="(q, index) in metadata.quiz.questions"
                :key="index"
                class="rounded-lg border p-3"
              >
                <div class="mb-3">
                  <div class="mb-2 flex items-start gap-2">
                    <span
                      class="bg-primary flex-shrink-0 rounded px-2 py-1 text-xs font-bold text-white"
                    >
                      Q{{ index + 1 }}
                    </span>
                    <p class="text-sm font-medium">{{ q.question }}</p>
                  </div>
                </div>

                <!-- Options -->
                <div class="mb-3 space-y-2">
                  <button
                    type="button"
                    v-for="(option, optIndex) in q.options"
                    :key="optIndex"
                    @click="selectAnswer(index, optIndex)"
                    class="w-full rounded border p-2 text-left text-sm transition-all"
                    :class="{
                      'border-green-500 bg-green-50 dark:bg-green-900':
                        selectedAnswers[index] !== undefined && optIndex === q.correctAnswer,
                      'border-red-500 bg-red-50 dark:bg-red-900':
                        selectedAnswers[index] === optIndex && optIndex !== q.correctAnswer,
                      'hover:bg-gray-50 dark:hover:bg-gray-800': selectedAnswers[index] === undefined,
                    }"
                    :disabled="selectedAnswers[index] !== undefined"
                  >
                    <div class="flex items-center gap-2">
                      <span class="flex-shrink-0 font-medium"
                        >{{ String.fromCharCode(65 + optIndex) }}.</span
                      >
                      <span>{{ option }}</span>
                      <i
                        v-if="selectedAnswers[index] !== undefined && optIndex === q.correctAnswer"
                        class="pi pi-check-circle ml-auto text-green-600"
                      ></i>
                      <i
                        v-if="selectedAnswers[index] === optIndex && optIndex !== q.correctAnswer"
                        class="pi pi-times-circle ml-auto text-red-600"
                      ></i>
                    </div>
                  </button>
                </div>

                <!-- Explanation (shown after answer) -->
                <div
                  v-if="selectedAnswers[index] !== undefined"
                  class="rounded bg-blue-50 p-3 dark:bg-blue-900"
                >
                  <div class="mb-1 flex items-center gap-2">
                    <i class="pi pi-info-circle text-sm"></i>
                    <span class="text-xs font-semibold">解説</span>
                  </div>
                  <p class="text-xs">{{ q.explanation }}</p>
                  <button
                    type="button"
                    v-if="q.relatedTimeSec !== undefined"
                    @click="$emit('jump-to-scene', q.relatedTimeSec)"
                    class="mt-2 flex items-center gap-2 text-xs text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <i class="pi pi-play-circle"></i>
                    <span
                      >関連箇所を見る ({{ formatTime(q.relatedTimeSec) }})</span
                    >
                  </button>
                </div>
              </div>

              <!-- Score Summary -->
              <div
                v-if="Object.keys(selectedAnswers).length === metadata.quiz.questions.length"
                class="border-primary bg-primary-50 dark:bg-primary-900 rounded-lg border-2 p-4"
              >
                <div class="text-center">
                  <i class="pi pi-trophy text-primary mb-2 text-3xl"></i>
                  <p class="text-lg font-bold">
                    スコア: {{ correctAnswersCount }} /
                    {{ metadata.quiz.questions.length }}
                  </p>
                  <p class="text-sm">
                    正解率:
                    {{ Math.round((correctAnswersCount / metadata.quiz.questions.length) * 100) }}%
                  </p>
                </div>
              </div>
            </div>
            <div
              v-else
              class="flex h-full items-center justify-center text-center"
            >
              <div>
                <i class="pi pi-info-circle mb-2 text-2xl"></i>
                <p class="text-sm">Quiz not available</p>
              </div>
            </div>
          </template>

          <!-- Ask AI Tab -->
          <template v-else-if="activeTab === 'ask'">
            <div class="flex h-full flex-col">
              <!-- Conversation History -->
              <div class="mb-3 flex-1 space-y-3 overflow-y-auto">
                <div
                  v-for="(item, i) in conversationHistory"
                  :key="i"
                  class="space-y-2"
                >
                  <!-- Question -->
                  <div class="rounded-lg bg-blue-100 p-2 dark:bg-blue-700">
                    <p class="text-sm font-medium">Q: {{ item.question }}</p>
                  </div>

                  <!-- Answer -->
                  <div class="rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
                    <p v-if="item.answer" class="mb-2 text-sm">
                      A: {{ item.answer }}
                    </p>
                    <div v-else class="flex items-center gap-2 text-sm">
                      <i class="pi pi-spin pi-spinner"></i>
                      <span
                        >回答を生成中...
                        ＊回答の生成には数分かかる場合があります＊</span
                      >
                    </div>

                    <!-- Relevant Scenes -->
                    <div
                      v-if="item.relevantScenes.length > 0"
                      class="mt-2 space-y-1"
                    >
                      <p class="text-xs font-medium">該当箇所:</p>
                      <button
                        type="button"
                        v-for="scene in item.relevantScenes"
                        :key="scene.startSec"
                        @click="$emit('jump-to-scene', scene.startSec)"
                        class="flex w-full items-center gap-2 rounded border p-2 text-left text-xs hover:bg-gray-100 dark:hover:bg-gray-700"
                      >
                        <i class="pi pi-play-circle"></i>
                        <span class="font-medium"
                          >{{ formatTime(scene.startSec) }}
                          - {{ formatTime(scene.endSec) }}</span
                        >
                        <span v-if="scene.description"
                          >{{ scene.description }}</span
                        >
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Empty State -->
                <div
                  v-if="conversationHistory.length === 0"
                  class="flex h-full flex-col items-center justify-center"
                >
                  <div class="text-center text-gray-500">
                    <i class="pi pi-comments mb-2 text-2xl"></i>
                    <p class="text-sm">この動画について質問してください</p>
                  </div>

                  <!-- Suggested Questions from Overview -->
                  <div
                    v-if="metadata?.overview?.suggestedQuestions?.length"
                    class="mt-4 w-full space-y-1"
                  >
                    <p class="text-xs font-medium text-gray-600">質問例:</p>
                    <button
                      type="button"
                      v-for="(q, index) in metadata.overview.suggestedQuestions"
                      :key="index"
                      @click="selectQuestion(q)"
                      class="block w-full rounded bg-gray-100 p-2 text-left text-xs hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600"
                    >
                      <i class="pi pi-question-circle mr-2 text-xs"></i>
                      {{ q }}
                    </button>
                  </div>
                </div>
              </div>

              <!-- Follow-up Questions -->
              <div v-if="followUpQuestions.length > 0" class="mb-2 space-y-1">
                <p class="text-xs font-medium">関連する質問:</p>
                <button
                  type="button"
                  v-for="q in followUpQuestions"
                  :key="q"
                  @click="selectQuestion(q)"
                  class="block w-full rounded bg-gray-100 p-2 text-left text-xs hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600"
                >
                  {{ q }}
                </button>
              </div>

              <!-- Question Input -->
              <div class="flex gap-2">
                <InputText
                  v-model="question"
                  placeholder="質問を入力..."
                  class="flex-1"
                  @keyup.enter="handleAsk"
                  :disabled="isAsking"
                />
                <Button
                  icon="pi pi-send"
                  @click="handleAsk"
                  :disabled="!question.trim() || isAsking"
                  :loading="isAsking"
                  size="small"
                />
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type {
  VideoMetadataSchema,
  VideoSearchResultSchema,
} from '@media-hub/core/api/schemas';
import { formatTime } from '@media-hub/core/utils/time-utils';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Tag from 'primevue/tag';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import type { z } from 'zod';
import * as mediaApi from '@/api/media';
import type { MediaItem } from '@/stores/media';
import MediaViewer from './MediaViewer.vue';

interface Props {
  media: MediaItem;
  poolId: string;
  scenes?: z.infer<typeof VideoSearchResultSchema>[];
  startTime?: number;
  activeTime?: number;
  isSearchMode?: boolean;
}

const props = defineProps<Props>();
defineEmits<{
  'jump-to-scene': [time: number];
}>();

const activeTab = ref<'overview' | 'timeline' | 'quiz' | 'ask'>('overview');
const question = ref('');
const isAsking = ref(false);
const followUpQuestions = ref<string[]>([]);
const selectedAnswers = ref<Record<number, number>>({});
const conversationHistory = ref<
  Array<{
    question: string;
    answer: string;
    relevantScenes: Array<{
      startSec: number;
      endSec: number;
      description?: string;
    }>;
  }>
>([]);
const leftContainer = ref<HTMLElement | null>(null);
const leftHeight = ref('auto');

const correctAnswersCount = computed(() => {
  const questions = metadata.value?.quiz?.questions;
  if (!questions) return 0;
  return Object.entries(selectedAnswers.value).filter(
    ([index, answer]) => answer === questions[Number(index)]?.correctAnswer,
  ).length;
});

const selectAnswer = (questionIndex: number, answerIndex: number) => {
  if (selectedAnswers.value[questionIndex] === undefined) {
    selectedAnswers.value[questionIndex] = answerIndex;
  }
};

// Reset conversation when media changes
watch(
  () => props.media.mediaId,
  () => {
    conversationHistory.value = [];
    followUpQuestions.value = [];
    question.value = '';
    selectedAnswers.value = {};
  },
);

const handleAsk = async () => {
  if (!question.value.trim() || isAsking.value) return;

  isAsking.value = true;
  const currentQuestion = question.value;
  question.value = '';

  // Show question immediately
  const questionIndex = conversationHistory.value.length;
  conversationHistory.value.push({
    question: currentQuestion,
    answer: '',
    relevantScenes: [],
  });

  try {
    const result = await mediaApi.askVideoQuestion(
      props.poolId,
      props.media.mediaId,
      currentQuestion,
      conversationHistory.value.filter((h) => h.answer), // Only send completed conversations
    );

    // Update with answer
    conversationHistory.value[questionIndex] = {
      question: currentQuestion,
      answer: result.answer,
      relevantScenes: result.relevantScenes,
    };

    followUpQuestions.value = result.followUpQuestions;
  } catch (error) {
    console.error('Ask failed:', error);
    conversationHistory.value[questionIndex] = {
      question: currentQuestion,
      answer: 'エラーが発生しました。もう一度お試しください。',
      relevantScenes: [],
    };
  } finally {
    isAsking.value = false;
  }
};

const selectQuestion = (q: string) => {
  question.value = q;
  void handleAsk();
};

const updateLeftHeight = () => {
  if (leftContainer.value) {
    leftHeight.value = `${leftContainer.value.offsetHeight}px`;
  }
};

onMounted(() => {
  setTimeout(updateLeftHeight, 100);

  if (leftContainer.value) {
    const resizeObserver = new ResizeObserver(updateLeftHeight);
    resizeObserver.observe(leftContainer.value);

    onUnmounted(() => {
      resizeObserver.disconnect();
    });
  }

  window.addEventListener('resize', updateLeftHeight);
});

onUnmounted(() => {
  window.removeEventListener('resize', updateLeftHeight);
});

// Parse metadata from JSON string
const metadata = computed<z.infer<typeof VideoMetadataSchema> | null>(() => {
  if (!props.media.metadata) return null;
  try {
    return JSON.parse(props.media.metadata);
  } catch {
    return null;
  }
});
</script>
