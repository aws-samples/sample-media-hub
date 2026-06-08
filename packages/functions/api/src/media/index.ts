// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { NotFoundException } from '@aws-sdk/client-s3vectors';
import { publishMediaEvent } from '@media-hub/core/api/appsync/events';
import { getOwnerIdFromRequest } from '@media-hub/core/api/auth';
import {
  DeleteMedia,
  GetMedia,
  ListMediaByPool,
  UpdateMediaInfo,
} from '@media-hub/core/api/dynamodb/media';
import {
  ConfigurationError,
  ValidationError,
} from '@media-hub/core/api/errors';
import {
  deleteS3Object,
  deleteS3Prefix,
  generateS3Key,
} from '@media-hub/core/api/s3/helper';
import { deleteMediaVectors } from '@media-hub/core/api/s3vectors/storage';
import {
  GetMediaResponseSchema,
  ListMediaResponseSchema,
  UpdateMediaRequestSchema,
  UpdateMediaResponseSchema,
} from '@media-hub/core/api/schemas';
import { Hono } from 'hono';
import { describeRoute } from 'hono-openapi';
import { validator } from 'hono-openapi/zod';
import type { Bindings } from '../app';
import { generateApiResponses } from '../helpers';
import { MediaAsk } from './ask';
import { MediaMetadata } from './metadata';

export const Media = {
  route: route(),
};

function route(): Hono<{ Bindings: Bindings }> {
  const app = new Hono<{ Bindings: Bindings }>();

  return (
    app
      // Add metadata routes
      .route('/', MediaMetadata.route)
      // Add ask routes
      .route('/', MediaAsk.route)

      .get(
        '/:poolId/media',
        describeRoute({
          description: 'Get media list for pool',
          validateResponse: true,
          responses: generateApiResponses(
            'Media list retrieved successfully',
            ListMediaResponseSchema,
          ),
        }),
        async (c) => {
          const ownerId = await getOwnerIdFromRequest(c);
          const poolId = c.req.param('poolId');
          const media = await ListMediaByPool(poolId, ownerId);
          return c.json({ media }, 200);
        },
      )

      .get(
        '/:poolId/media/:mediaId',
        describeRoute({
          description: 'Get single media item',
          validateResponse: true,
          responses: generateApiResponses(
            'Media retrieved successfully',
            GetMediaResponseSchema,
          ),
        }),
        async (c) => {
          const ownerId = await getOwnerIdFromRequest(c);
          const poolId = c.req.param('poolId');
          const mediaId = c.req.param('mediaId');
          const media = await GetMedia(poolId, mediaId, ownerId);
          return c.json({ media }, 200);
        },
      )

      .put(
        '/:poolId/media/:mediaId',
        describeRoute({
          description: 'Update media item',
          validateResponse: true,
          responses: generateApiResponses(
            'Media updated successfully',
            UpdateMediaResponseSchema,
          ),
        }),
        validator('json', UpdateMediaRequestSchema, (result, _c) => {
          if (!result.success) {
            throw new ValidationError('Invalid input');
          }
        }),
        async (c) => {
          const ownerId = await getOwnerIdFromRequest(c);
          const poolId = c.req.param('poolId');
          const mediaId = c.req.param('mediaId');
          const updates = c.req.valid('json');
          const media = await UpdateMediaInfo(
            poolId,
            mediaId,
            ownerId,
            updates,
          );
          return c.json({ media }, 200);
        },
      )

      .delete(
        '/:poolId/media/:mediaId',
        describeRoute({
          description: 'Delete media item',
          responses: generateApiResponses('Media deleted successfully', null),
        }),
        async (c) => {
          const ownerId = await getOwnerIdFromRequest(c);
          const poolId = c.req.param('poolId');
          const mediaId = c.req.param('mediaId');
          const media = await GetMedia(poolId, mediaId, ownerId);

          const bucketName = process.env.APP_BUCKET_NAME;
          if (!bucketName) throw new ConfigurationError('Feature not enabled');
          const s3Key = generateS3Key(
            ownerId,
            poolId,
            mediaId,
            media.mediaType,
            media.extension,
          );

          try {
            // Delete vectors (ListVectors may throw NotFoundException)
            try {
              await deleteMediaVectors(poolId, mediaId, ownerId);
            } catch (error) {
              if (error instanceof NotFoundException) {
                console.log('Vector index not found, skipping vector deletion');
              } else {
                throw error;
              }
            }

            // Delete embeddings folder (S3 operations are idempotent)
            const embeddingsPrefix = `embeddings/${ownerId}/${poolId}/${mediaId}/`;
            await deleteS3Prefix(bucketName, embeddingsPrefix);

            // Delete S3 object (S3 DeleteObject is idempotent)
            await deleteS3Object(bucketName, s3Key);

            // Delete DynamoDB record
            await DeleteMedia(poolId, mediaId);

            await publishMediaEvent(
              poolId,
              mediaId,
              'media.deletion.completed',
              {
                fileName: media.fileName,
                updatedAt: new Date().toISOString(),
              },
            );

            return c.json({ message: 'Media deleted successfully' }, 200);
          } catch (error) {
            console.error(`Error during deletion for media ${mediaId}:`, error);
            throw new Error(
              `Failed to delete media: ${(error as Error).message}`,
            );
          }
        },
      )
  );
}
