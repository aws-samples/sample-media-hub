// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { z } from 'zod';

/**
 * Common schemas
 */
export const ThumbnailSchema = z
  .object({
    image: z.string().optional(),
    backgroundColor: z.string().optional(),
    emoji: z.string().optional(),
  })
  .optional();

/**
 * Pool schemas
 */
export const EmbeddingModelIdSchema = z.enum([
  'amazon.nova-2-multimodal-embeddings-v1:0',
  'twelvelabs.marengo-embed-3-0-v1:0',
]);

export const PoolItemSchema = z.object({
  PK: z.string(), // poolId
  SK: z.literal('POOL'),
  poolName: z.string(),
  ownerId: z.string(),
  thumbnail: ThumbnailSchema,
  embeddingModelId: EmbeddingModelIdSchema.default(
    'amazon.nova-2-multimodal-embeddings-v1:0',
  ),
  embeddingDimension: z.number().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const CreatePoolRequestSchema = z.object({
  embeddingModelId: EmbeddingModelIdSchema,
  embeddingDimension: z.number().positive(),
});

export const CreatePoolResponseSchema = z.object({
  pool: PoolItemSchema,
});

export const UpdatePoolRequestSchema = z.object({
  poolName: z.string().optional(),
  thumbnail: ThumbnailSchema,
});
export const UpdatePoolResponseSchema = z.object({
  pool: PoolItemSchema,
});

export const ListPoolsResponseSchema = z.object({
  pools: z.array(PoolItemSchema),
});

/**
 * Video Metadata schemas
 */
export const VideoOverviewSchema = z.object({
  summary: z.string(),
  keywords: z.array(z.string()),
  language: z.string(),
  suggestedQuestions: z.array(z.string()),
});

export const ChapterSchema = z.object({
  startSec: z.number(),
  endSec: z.number(),
  title: z.string(),
  summary: z.string(),
  keywords: z.array(z.string()).optional(),
});

export const TimelineSchema = z.array(ChapterSchema);

export const QuizQuestionSchema = z.object({
  question: z.string().describe('問題文'),
  options: z.array(z.string()).describe('選択肢'),
  correctAnswer: z.number().describe('正解のインデックス（0から始まる）'),
  explanation: z.string().describe('解説'),
  relatedTimeSec: z.number().optional().describe('関連する動画の時刻（秒）'),
});

export const VideoQuizSchema = z.object({
  questions: z.array(QuizQuestionSchema),
});

export const VideoMetadataSchema = z.object({
  overview: VideoOverviewSchema,
  timeline: TimelineSchema.optional(),
  quiz: VideoQuizSchema.optional(),
});

/**
 * Media schemas
 */
export const ProcessingStepSchema = z.object({
  name: z.string(),
  status: z.enum(['PENDING', 'COMPLETED', 'FAILED']),
  error: z.string().optional(),
});

export const ProcessingStateSchema = z.object({
  steps: z.array(ProcessingStepSchema),
  attemptCount: z.number(),
  lastAttemptAt: z.string(),
});

export const MediaItemSchema = z.object({
  PK: z.string(), // poolId
  SK: z.string(), // MEDIA#MediaID
  ownerId: z.string(),
  mediaId: z.string(),
  fileName: z.string(),
  extension: z.string(),
  mediaType: z.string(), // MIME type image/jpeg, audio/mpeg, video/mp4, etc..
  createdAt: z.string(),
  updatedAt: z.string(),
  metadata: z.string().optional(), // JSON string (VideoMetadataSchema) for flexibility
  processingState: ProcessingStateSchema,
});

export const MediaDownloadUrlResponse = z.object({
  signedUrl: z.string(),
});

export const UpdateMediaRequestSchema = z.object({
  fileName: z.string().optional(),
  metadata: z.string().optional(),
});

export const UpdateMediaResponseSchema = z.object({
  media: MediaItemSchema,
});

export const ListMediaResponseSchema = z.object({
  media: z.array(MediaItemSchema),
});

export const GetMediaResponseSchema = z.object({
  media: MediaItemSchema,
});

/**
 * S3 Upload schemas
 */
export const MediaUploadUrlInput = z.object({
  filename: z.string(),
  poolId: z.string(),
  mediaType: z.string(),
});
export const MediaUploadUrlResponse = z.object({
  signedUrl: z.string(),
  mediaId: z.string(),
  mediaItem: MediaItemSchema,
});

/**
 * Metadata Generation schemas
 */
export const GenerateMetadataResponseSchema = z.object({
  metadata: VideoMetadataSchema,
});

export const GenerateOverviewResponseSchema = z.object({
  overview: VideoOverviewSchema,
});

export const GenerateTimelineResponseSchema = z.object({
  timeline: TimelineSchema,
});

export const GenerateQuizResponseSchema = z.object({
  quiz: VideoQuizSchema,
});

/**
 * Retry schemas
 */
export const RetryOptionsSchema = z.object({
  maxRetries: z.number().int().nonnegative().optional(),
  initialDelayMs: z.number().positive().optional(),
  operationName: z.string().optional(),
});

/**
 * Bedrock Pegasus schemas
 */
export const PegasusOptionsSchema = z.object({
  temperature: z.number().min(0).max(1).optional(),
  maxOutputTokens: z.number().positive().optional(),
  maxRetries: z.number().int().nonnegative().optional(),
});

/**
 * Video Q&A schemas
 */
export const ConversationHistorySchema = z.array(
  z.object({
    question: z.string(),
    answer: z.string(),
  }),
);

export const AskVideoRequestSchema = z.object({
  question: z.string().min(1).max(500),
  conversationHistory: ConversationHistorySchema.optional(),
});

export const RelevantSceneSchema = z.object({
  startSec: z.number(),
  endSec: z.number(),
  description: z.string().optional(),
});

export const AskVideoResponseSchema = z.object({
  answer: z.string(),
  relevantScenes: z.array(RelevantSceneSchema),
  followUpQuestions: z.array(z.string()),
});

/**
 * S3 Vectors Index schemas
 */
export const CreateVectorIndexRequestSchema = z.object({
  indexName: z.string().min(3).max(63),
  embeddingDimension: z.number().positive(),
});

/**
 * Video search schemas
 */
export const EmbeddingOptionSchema = z.enum([
  'visual',
  'audio',
  'transcription',
  // Marengo 3.0 only — emitted when indexing requests
  // embeddingType: ['fused_embedding']. text_image search queries match here.
  'fused',
]);
export const EmbeddingScopeSchema = z.enum(['clip', 'asset']);

export const SearchImageFormatSchema = z.enum(['png', 'jpeg', 'gif', 'webp']);

export const SearchImageInputSchema = z.object({
  s3Key: z.string().min(1),
  format: SearchImageFormatSchema,
});

export const SearchImageUploadUrlRequestSchema = z.object({
  format: SearchImageFormatSchema,
});

export const SearchImageUploadUrlResponseSchema = z.object({
  signedUrl: z.string(),
  s3Key: z.string(),
});

export const VideoSearchRequestSchema = z
  .object({
    query: z.string().max(500).optional(),
    image: SearchImageInputSchema.optional(),
    topK: z.number().min(1).max(100).optional(),
    poolId: z.string(),
    embeddingOption: EmbeddingOptionSchema.optional(),
    embeddingScope: EmbeddingScopeSchema.optional(),
    // Nova-only: weight applied to the image vector when fusing text+image
    // queries client-side. Ignored for Marengo (server-side text_image fusion).
    imageWeight: z.number().min(0).max(1).optional(),
  })
  .refine(
    (d) => (d.query && d.query.trim().length > 0) || d.image !== undefined,
    { message: 'Either query or image must be provided' },
  );

export const VideoSearchResultSchema = z.object({
  rank: z.number(),
  distance: z.number(),
  mediaId: z.string(),
  ownerId: z.string(),
  poolId: z.string(),
  fileName: z.string(),
  mediaType: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  startSec: z.number(),
  endSec: z.number(),
  embeddingMetadata: z.record(z.any()),
  uploadedAt: z.string(),
  // Optional fields from S3MediaInfo
  bucket: z.string().optional(),
  objectKey: z.string().optional(),
  mediaFolder: z.string().optional(),
  extension: z.string().optional(),
});

export const VideoSearchResponseSchema = z.object({
  results: z.array(VideoSearchResultSchema),
});

/**
 * Media Event schemas
 */
export const MediaEventDataSchema = MediaItemSchema.pick({
  fileName: true,
  processingState: true,
  updatedAt: true,
  metadata: true,
}).partial();

export const MediaEventSchema = z.object({
  id: z.string().uuid(),
  source: z.string(), // e.g., 'media-hub/media', 'media-hub/analysis'
  type: z.string(), // e.g., 'media.upload.progress', 'media.analysis.completed'
  subject: z.string(), // Format: pool/{poolId}/media/{mediaId}
  time: z.string().datetime(),
  data: MediaEventDataSchema,
});
