// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { getOwnerIdFromRequest } from '@media-hub/core/api/auth';
import {
  DeleteMedia,
  ListMediaByPool,
} from '@media-hub/core/api/dynamodb/media';
import {
  CreatePool,
  DeletePool,
  GetPool,
  ListPoolsByOwner,
  UpdatePool,
} from '@media-hub/core/api/dynamodb/pools';
import {
  ConfigurationError,
  ValidationError,
} from '@media-hub/core/api/errors';
import { deleteS3Prefix } from '@media-hub/core/api/s3/helper';
import { deleteVectorIndex } from '@media-hub/core/api/s3vectors';
import {
  CreatePoolRequestSchema,
  CreatePoolResponseSchema,
  ListPoolsResponseSchema,
  UpdatePoolRequestSchema,
  UpdatePoolResponseSchema,
} from '@media-hub/core/api/schemas';
import { Hono } from 'hono';
import { describeRoute } from 'hono-openapi';
import { validator } from 'hono-openapi/zod';
import type { Bindings } from '../app';
import { generateApiResponses } from '../helpers';

export const Pools = {
  route: route(),
};

function route(): Hono<{ Bindings: Bindings }> {
  const app = new Hono<{ Bindings: Bindings }>();

  return app
    .get(
      '/',
      describeRoute({
        description: 'Get user pools',
        validateResponse: true,
        responses: generateApiResponses(
          'Pool list retrieved successfully',
          ListPoolsResponseSchema,
        ),
      }),
      async (c) => {
        const ownerId = await getOwnerIdFromRequest(c);
        const pools = await ListPoolsByOwner(ownerId);
        return c.json({ pools }, 200);
      },
    )

    .post(
      '/',
      describeRoute({
        description: 'Create new pool',
        validateResponse: true,
        responses: generateApiResponses(
          'Pool created successfully',
          CreatePoolResponseSchema,
        ),
      }),
      validator('json', CreatePoolRequestSchema, (result, _c) => {
        if (!result.success) {
          throw new ValidationError('Invalid input');
        }
      }),
      async (c) => {
        const ownerId = await getOwnerIdFromRequest(c);
        const { embeddingModelId, embeddingDimension } = c.req.valid('json');
        const pool = await CreatePool(
          ownerId,
          embeddingModelId,
          embeddingDimension,
        );
        return c.json({ pool }, 201);
      },
    )

    .put(
      '/:poolId',
      describeRoute({
        description: 'Update pool',
        validateResponse: true,
        responses: generateApiResponses(
          'Pool updated successfully',
          UpdatePoolResponseSchema,
        ),
      }),
      validator('json', UpdatePoolRequestSchema, (result, _c) => {
        if (!result.success) {
          throw new ValidationError('Invalid input');
        }
      }),
      async (c) => {
        const ownerId = await getOwnerIdFromRequest(c);
        const poolId = c.req.param('poolId');
        const updates = c.req.valid('json');
        const pool = await UpdatePool(poolId, ownerId, updates);
        return c.json({ pool }, 200);
      },
    )

    .delete(
      '/:poolId',
      describeRoute({
        description: 'Delete pool',
        responses: generateApiResponses('Pool deleted successfully', null),
      }),
      async (c) => {
        const ownerId = await getOwnerIdFromRequest(c);
        const poolId = c.req.param('poolId');

        const bucketName = process.env.APP_BUCKET_NAME;
        if (!bucketName) throw new ConfigurationError('Feature not enabled');

        // Verify ownership
        await GetPool(poolId, ownerId);

        // Delete S3 resources
        await deleteS3Prefix(bucketName, `media/${ownerId}/${poolId}/`);
        await deleteS3Prefix(bucketName, `embeddings/${ownerId}/${poolId}/`);

        // Delete S3 Vectors index (may throw error if not exists)
        try {
          await deleteVectorIndex(poolId);
        } catch (error) {
          console.log('Failed to delete vector index (may not exist):', error);
        }

        // Delete all media records from DynamoDB
        const mediaList = await ListMediaByPool(poolId, ownerId);
        for (const media of mediaList) {
          await DeleteMedia(poolId, media.mediaId);
        }

        // Delete the pool from DynamoDB
        await DeletePool(poolId);

        return c.json({ message: 'Pool deleted successfully' }, 200);
      },
    );
}
