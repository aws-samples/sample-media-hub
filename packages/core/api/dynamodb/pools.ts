// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { z } from 'zod';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors';
import type { EmbeddingModelIdSchema, ThumbnailSchema } from '../schemas';
import { PoolItemSchema } from '../schemas';
import {
  CreateItem,
  DeleteItem,
  GetItem,
  ScanItems,
  UpdateItem,
} from './common';

export async function CreatePool(
  ownerId: string,
  embeddingModelId: z.infer<typeof EmbeddingModelIdSchema>,
  embeddingDimension: number,
): Promise<z.infer<typeof PoolItemSchema>> {
  const poolId = crypto.randomUUID();
  const defaultName = 'Untitled Pool';

  const item: z.infer<typeof PoolItemSchema> = {
    PK: poolId,
    SK: 'POOL',
    poolName: defaultName,
    ownerId,
    thumbnail: undefined,
    embeddingModelId,
    embeddingDimension,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return (await CreateItem(item)) as z.infer<typeof PoolItemSchema>;
}

export async function GetPool(
  poolId: string,
  ownerId: string,
): Promise<z.infer<typeof PoolItemSchema>> {
  const item = await GetItem({ PK: poolId, SK: 'POOL' });
  if (!item) throw new NotFoundError('Pool');

  const parseResult = PoolItemSchema.safeParse(item);
  if (!parseResult.success) throw new ValidationError('Invalid pool data');

  if (parseResult.data.ownerId !== ownerId) {
    throw new ForbiddenError();
  }

  return parseResult.data;
}

export async function ListPoolsByOwner(
  ownerId: string,
): Promise<z.infer<typeof PoolItemSchema>[]> {
  const items = await ScanItems('ownerId = :ownerId AND SK = :sk', {
    ':ownerId': ownerId,
    ':sk': 'POOL',
  });
  const parseResult = z.array(PoolItemSchema).safeParse(items);
  if (!parseResult.success) {
    throw new ValidationError('Invalid pool data');
  }
  return parseResult.data;
}

export async function UpdatePool(
  poolId: string,
  ownerId: string,
  updates: { poolName?: string; thumbnail?: z.infer<typeof ThumbnailSchema> },
): Promise<z.infer<typeof PoolItemSchema> | null> {
  // First verify ownership
  const item = await GetItem({ PK: poolId, SK: 'POOL' });
  if (!item) {
    throw new NotFoundError('Pool');
  }
  const parseResult = PoolItemSchema.safeParse(item);
  if (!parseResult.success) {
    throw new ValidationError('Invalid pool data');
  }

  if (parseResult.data.ownerId !== ownerId) {
    throw new ForbiddenError();
  }

  // Build update expression
  const updateExpressions: string[] = [];
  const expressionAttributeNames: Record<string, string> = {};
  const expressionAttributeValues: Record<string, unknown> = {};

  if (updates.poolName !== undefined) {
    updateExpressions.push('#poolName = :poolName');
    expressionAttributeNames['#poolName'] = 'poolName';
    expressionAttributeValues[':poolName'] = updates.poolName;
  }

  if (updates.thumbnail !== undefined) {
    updateExpressions.push('#thumbnail = :thumbnail');
    expressionAttributeNames['#thumbnail'] = 'thumbnail';
    expressionAttributeValues[':thumbnail'] = updates.thumbnail;
  }

  updateExpressions.push('#updatedAt = :updatedAt');
  expressionAttributeNames['#updatedAt'] = 'updatedAt';
  expressionAttributeValues[':updatedAt'] = new Date().toISOString();

  const updateExpression = `SET ${updateExpressions.join(', ')}`;

  expressionAttributeValues[':ownerId'] = ownerId;

  const updatedItem = await UpdateItem(
    { PK: poolId, SK: 'POOL' },
    updateExpression,
    expressionAttributeNames,
    expressionAttributeValues,
    'ownerId = :ownerId',
  );

  return updatedItem as z.infer<typeof PoolItemSchema>;
}

export async function DeletePool(poolId: string): Promise<void> {
  await DeleteItem({ PK: poolId, SK: 'POOL' });
}
