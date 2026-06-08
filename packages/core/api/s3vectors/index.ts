// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import {
  CreateIndexCommand,
  DeleteIndexCommand,
} from '@aws-sdk/client-s3vectors';
import type { z } from 'zod';
import { s3VectorsClient } from '../../aws/clients';
import { ConfigurationError } from '../errors';
import type { CreateVectorIndexRequestSchema } from '../schemas';

/**
 * Create a vector index for a pool in S3 Vectors
 */
export async function createVectorIndex({
  indexName,
  embeddingDimension,
}: z.infer<typeof CreateVectorIndexRequestSchema>): Promise<void> {
  const vectorBucketArn = process.env.S3VECTOR_BUCKET_ARN;

  if (!vectorBucketArn) throw new ConfigurationError('Feature not enabled');

  const client = s3VectorsClient();
  const command = new CreateIndexCommand({
    vectorBucketArn,
    indexName,
    dataType: 'float32',
    dimension: embeddingDimension,
    distanceMetric: 'cosine',
  });

  await client.send(command);
}

/**
 * Delete a vector index for a pool in S3 Vectors
 */
export async function deleteVectorIndex(indexName: string): Promise<void> {
  const vectorBucketName = process.env.S3VECTOR_BUCKET_NAME;
  if (!vectorBucketName) throw new ConfigurationError('Feature not enabled');

  const client = s3VectorsClient();
  const command = new DeleteIndexCommand({
    vectorBucketName,
    indexName,
  });
  await client.send(command);
}
