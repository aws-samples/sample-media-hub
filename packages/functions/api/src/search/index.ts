// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { getOwnerIdFromRequest } from '@media-hub/core/api/auth';
import {
  MARENGO_3_0_MODEL_ID,
  NOVA_2_MULTIMODAL_MODEL_ID,
} from '@media-hub/core/api/bedrock/models';
import { searchVideos } from '@media-hub/core/api/bedrock/search/video-search';
import { GetPool } from '@media-hub/core/api/dynamodb/pools';
import {
  ConfigurationError,
  ForbiddenError,
  ValidationError,
} from '@media-hub/core/api/errors';
import { presignedUrl } from '@media-hub/core/api/s3/presigner';
import {
  type EmbeddingOptionSchema,
  SearchImageUploadUrlRequestSchema,
  SearchImageUploadUrlResponseSchema,
  VideoSearchRequestSchema,
  VideoSearchResponseSchema,
} from '@media-hub/core/api/schemas';
import { Hono } from 'hono';
import { describeRoute } from 'hono-openapi';
import { validator } from 'hono-openapi/zod';
import type { z } from 'zod';
import type { Bindings } from '../app';
import { generateApiResponses } from '../helpers';

type EmbeddingOption = z.infer<typeof EmbeddingOptionSchema>;

export const Search = {
  route: route(),
};

function route(): Hono<{ Bindings: Bindings }> {
  const app = new Hono<{ Bindings: Bindings }>();

  return app
    .post(
      '/image-upload-url',
      describeRoute({
        description:
          'Generate a presigned PUT URL for an ephemeral search-image upload',
        validateResponse: true,
        responses: generateApiResponses(
          'Presigned URL generated',
          SearchImageUploadUrlResponseSchema,
        ),
      }),
      validator('json', SearchImageUploadUrlRequestSchema, (result, _c) => {
        if (!result.success) {
          throw new ValidationError('Invalid input');
        }
      }),
      async (c) => {
        const bucketName = process.env.APP_BUCKET_NAME;
        if (!bucketName) throw new ConfigurationError('Feature not enabled');

        const ownerId = await getOwnerIdFromRequest(c);
        const { format } = c.req.valid('json');
        const s3Key = `search-images/${ownerId}/${crypto.randomUUID()}.${format}`;

        const { signedUrl } = await presignedUrl({
          s3Key,
          bucketName,
          expiresIn: 600,
          kmsKeyId: process.env.APP_BUCKET_KEY_ID || undefined,
        });

        return c.json({ signedUrl, s3Key }, 200);
      },
    )
    .post(
      '/videos',
      describeRoute({
        description: 'Search videos using semantic search',
        validateResponse: true,
        responses: generateApiResponses(
          'Video search completed successfully',
          VideoSearchResponseSchema,
        ),
      }),
      validator('json', VideoSearchRequestSchema, (result, _c) => {
        if (!result.success) {
          throw new ValidationError('Invalid input');
        }
      }),
      async (c) => {
        const ownerId = await getOwnerIdFromRequest(c);
        const {
          query,
          image,
          topK = 30,
          poolId,
          embeddingOption,
          embeddingScope,
          imageWeight,
        } = c.req.valid('json');

        // GetPool enforces poolId ownership and gives us the canonical
        // embedding model/dimension — never trust client-supplied values.
        const pool = await GetPool(poolId, ownerId);

        if (image && !image.s3Key.startsWith(`search-images/${ownerId}/`)) {
          throw new ForbiddenError();
        }
        if (image && !image.s3Key.endsWith(`.${image.format}`)) {
          throw new ValidationError('image.s3Key extension must match format');
        }

        if (
          imageWeight !== undefined &&
          pool.embeddingModelId !== NOVA_2_MULTIMODAL_MODEL_ID
        ) {
          throw new ValidationError(
            'imageWeight is only supported for Nova multimodal embeddings',
          );
        }

        const resolvedEmbeddingOption = resolveMarengoEmbeddingOption({
          modelId: pool.embeddingModelId,
          hasImage: image !== undefined,
          hasQuery: !!query?.trim(),
          requested: embeddingOption,
        });

        try {
          const results = await searchVideos(
            query,
            image,
            topK,
            poolId,
            pool.embeddingModelId,
            pool.embeddingDimension,
            resolvedEmbeddingOption,
            embeddingScope,
            imageWeight,
          );
          return c.json({ results }, 200);
        } catch (err) {
          // The presigned tmp object is lifecycle-expired (1 day). Surface
          // a friendly message so the user knows to re-attach.
          if (err instanceof Error && /NoSuchKey/i.test(err.message)) {
            throw new ValidationError(
              'Search image is no longer available. Please re-attach the image.',
            );
          }
          throw err;
        }
      },
    );
}

/**
 * Marengo indexes visual / audio / transcription / fused as separate vectors.
 * An image-only query is only meaningful against `visual`, and a text+image
 * query (Marengo's `text_image` inputType) is only meaningful against `fused`.
 * If the client requested a different option for an image query, reject —
 * silently overriding would surprise callers who set the filter on purpose.
 */
function resolveMarengoEmbeddingOption(args: {
  modelId: string;
  hasImage: boolean;
  hasQuery: boolean;
  requested: EmbeddingOption | undefined;
}): EmbeddingOption | undefined {
  if (args.modelId !== MARENGO_3_0_MODEL_ID || !args.hasImage) {
    return args.requested;
  }
  const required: EmbeddingOption = args.hasQuery ? 'fused' : 'visual';
  if (args.requested && args.requested !== required) {
    throw new ValidationError(
      `Image queries on Marengo require embeddingOption="${required}", got "${args.requested}"`,
    );
  }
  return required;
}
