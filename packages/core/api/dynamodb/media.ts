// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { z } from 'zod';
import type { S3MediaInfo } from '../../types';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors';
import { MediaItemSchema } from '../schemas';
import {
  CreateItem,
  DeleteItem,
  GetItem,
  ScanItems,
  UpdateItem,
} from './common';

export async function CreateMedia(
  mediaInfo: S3MediaInfo,
): Promise<z.infer<typeof MediaItemSchema>> {
  const item: z.infer<typeof MediaItemSchema> = {
    PK: mediaInfo.poolId,
    SK: `MEDIA#${mediaInfo.mediaId}`,
    ownerId: mediaInfo.ownerId,
    mediaId: mediaInfo.mediaId,
    fileName: mediaInfo.fileName,
    extension: mediaInfo.extension,
    mediaType: mediaInfo.mediaType,
    processingState: {
      steps: [
        { name: 's3_uploaded', status: 'PENDING' },
        { name: 'sqs_waiting', status: 'PENDING' },
        { name: 'embeddings_stored', status: 'PENDING' },
        { name: 'metadata_generated', status: 'PENDING' },
      ],
      attemptCount: 0,
      lastAttemptAt: new Date().toISOString(),
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return (await CreateItem(item)) as z.infer<typeof MediaItemSchema>;
}

export async function GetMedia(
  poolId: string,
  mediaId: string,
  ownerId: string,
): Promise<z.infer<typeof MediaItemSchema>> {
  const item = await GetItem({ PK: poolId, SK: `MEDIA#${mediaId}` });
  if (!item) throw new NotFoundError('Media');

  const parseResult = MediaItemSchema.safeParse(item);
  if (!parseResult.success) throw new ValidationError('Invalid media data');

  if (parseResult.data.ownerId !== ownerId) {
    throw new ForbiddenError();
  }

  return parseResult.data;
}

export async function ListMediaByPool(
  poolId: string,
  ownerId?: string,
): Promise<z.infer<typeof MediaItemSchema>[]> {
  const filterExpression = ownerId
    ? 'PK = :poolId AND begins_with(SK, :skPrefix) AND ownerId = :ownerId'
    : 'PK = :poolId AND begins_with(SK, :skPrefix)';

  const expressionAttributeValues = ownerId
    ? { ':poolId': poolId, ':skPrefix': 'MEDIA#', ':ownerId': ownerId }
    : { ':poolId': poolId, ':skPrefix': 'MEDIA#' };

  const items = await ScanItems(filterExpression, expressionAttributeValues);

  const parseResult = z.array(MediaItemSchema).safeParse(items);
  if (!parseResult.success) {
    throw new ValidationError('Invalid media data');
  }
  return parseResult.data;
}

export async function UpdateMediaInfo(
  poolId: string,
  mediaId: string,
  ownerId: string,
  updates: {
    fileName?: string;
    metadata?: z.infer<typeof MediaItemSchema>['metadata'];
    processingState?: z.infer<typeof MediaItemSchema>['processingState'];
  },
): Promise<z.infer<typeof MediaItemSchema>> {
  const updateExpressions: string[] = [];
  const expressionAttributeNames: Record<string, string> = {};
  const expressionAttributeValues: Record<string, unknown> = {};

  if (updates.fileName !== undefined) {
    updateExpressions.push('#fileName = :fileName');
    expressionAttributeNames['#fileName'] = 'fileName';
    expressionAttributeValues[':fileName'] = updates.fileName;
  }

  if (updates.processingState !== undefined) {
    updateExpressions.push('#processingState = :processingState');
    expressionAttributeNames['#processingState'] = 'processingState';
    expressionAttributeValues[':processingState'] = updates.processingState;
  }

  if (updates.metadata !== undefined) {
    updateExpressions.push('#metadata = :metadata');
    expressionAttributeNames['#metadata'] = 'metadata';
    expressionAttributeValues[':metadata'] = updates.metadata;
  }

  updateExpressions.push('#updatedAt = :updatedAt');
  expressionAttributeNames['#updatedAt'] = 'updatedAt';
  expressionAttributeValues[':updatedAt'] = new Date().toISOString();

  const updateExpression = `SET ${updateExpressions.join(', ')}`;

  expressionAttributeValues[':ownerId'] = ownerId;

  const updatedItem = await UpdateItem(
    { PK: poolId, SK: `MEDIA#${mediaId}` },
    updateExpression,
    expressionAttributeNames,
    expressionAttributeValues,
    'ownerId = :ownerId',
  );

  return updatedItem as z.infer<typeof MediaItemSchema>;
}

export async function DeleteMedia(
  poolId: string,
  mediaId: string,
): Promise<void> {
  await DeleteItem({ PK: poolId, SK: `MEDIA#${mediaId}` });
}
