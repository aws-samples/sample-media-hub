// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { getOwnerIdFromRequest } from '@media-hub/core/api/auth';
import { GetPool } from '@media-hub/core/api/dynamodb/pools';
import { createVectorIndex } from '@media-hub/core/api/s3vectors';
import { Hono } from 'hono';
import { describeRoute } from 'hono-openapi';
import type { Bindings } from '../app';

export const S3VectorsApi = {
  route: route(),
};

function route(): Hono<{ Bindings: Bindings }> {
  const app = new Hono<{ Bindings: Bindings }>();

  return app.post(
    '/index/:poolId',
    describeRoute({
      description: 'Create vector index for pool',
    }),
    async (c) => {
      const ownerId = await getOwnerIdFromRequest(c);
      const poolId = c.req.param('poolId');

      const pool = await GetPool(poolId, ownerId);

      await createVectorIndex({
        indexName: poolId,
        embeddingDimension: pool.embeddingDimension,
      });

      return c.body(null, 204);
    },
  );
}
