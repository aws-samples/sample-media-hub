// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import {
  DeleteVectorsCommand,
  ListVectorsCommand,
  PutVectorsCommand,
} from '@aws-sdk/client-s3vectors';
import { s3VectorsClient } from '../../aws/clients';
import type { S3MediaInfo, VideoEmbedding } from '../../types';

const s3Vectors = s3VectorsClient();

const CONFIG = {
  BATCH_SIZE: 500, // S3 Vectors batch size limit
};

export async function saveEmbeddingsToS3Vectors(
  mediaInfo: S3MediaInfo,
  embeddings: VideoEmbedding[],
) {
  const indexName = mediaInfo.poolId;
  console.log(
    `Saving ${embeddings.length} embeddings to S3 Vectors index: ${indexName}`,
  );

  const vectors = embeddings.map((embedding, index) => ({
    key: `${mediaInfo.mediaId}-${index}`,
    data: {
      float32: embedding.embedding,
    },
    metadata: {
      ...mediaInfo,
      ...embedding.metadata,
      startSec: embedding.startTime,
      endSec: embedding.endTime,
      uploadedAt: new Date().toISOString(),
    },
  }));

  // Process in batches
  for (let i = 0; i < vectors.length; i += CONFIG.BATCH_SIZE) {
    const batch = vectors.slice(i, i + CONFIG.BATCH_SIZE);

    const command = new PutVectorsCommand({
      vectorBucketName: process.env.S3VECTOR_BUCKET_NAME,
      indexName,
      vectors: batch,
    });

    await s3Vectors.send(command);
    console.log(
      `Saved batch ${Math.floor(i / CONFIG.BATCH_SIZE) + 1}: ${batch.length} vectors to ${indexName}`,
    );
  }

  console.log(
    `Successfully saved all ${vectors.length} vectors to ${indexName}`,
  );
}

export async function deleteMediaVectors(
  poolId: string,
  mediaId: string,
  ownerId: string,
): Promise<void> {
  console.log(
    `Deleting vectors for media ${mediaId} (owner: ${ownerId}) from S3 Vectors index: ${poolId}`,
  );

  const keysToDelete: string[] = [];
  let nextToken: string | undefined;

  do {
    const listCommand = new ListVectorsCommand({
      vectorBucketName: process.env.S3VECTOR_BUCKET_NAME,
      indexName: poolId,
      maxResults: 1000,
      nextToken,
      returnData: false,
      returnMetadata: true,
    });

    const listResponse = await s3Vectors.send(listCommand);

    if (listResponse.vectors) {
      for (const vector of listResponse.vectors) {
        const metadata = vector.metadata as Record<string, string> | undefined;
        if (
          metadata?.mediaId === mediaId &&
          metadata?.ownerId === ownerId &&
          vector.key
        ) {
          keysToDelete.push(vector.key);
        }
      }
    }

    nextToken = listResponse.nextToken;
  } while (nextToken);

  if (keysToDelete.length === 0) {
    console.log(`No vectors found for media ${mediaId}`);
    return;
  }

  const batchSize = 500;
  for (let i = 0; i < keysToDelete.length; i += batchSize) {
    const batch = keysToDelete.slice(i, i + batchSize);

    const deleteCommand = new DeleteVectorsCommand({
      vectorBucketName: process.env.S3VECTOR_BUCKET_NAME,
      indexName: poolId,
      keys: batch,
    });

    await s3Vectors.send(deleteCommand);
  }

  console.log(
    `Successfully deleted ${keysToDelete.length} vectors for media ${mediaId}`,
  );
}
