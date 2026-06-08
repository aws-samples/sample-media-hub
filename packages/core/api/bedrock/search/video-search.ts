// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { QueryVectorsCommand } from '@aws-sdk/client-s3vectors';
import type { DocumentType } from '@smithy/types';
import type { z } from 'zod';
import { s3VectorsClient } from '../../../aws/clients';
import { formatTime } from '../../../utils/time-utils';
import { ConfigurationError, ValidationError } from '../../errors';
import type {
  EmbeddingOptionSchema,
  SearchImageInputSchema,
} from '../../schemas';
import type { EmbeddingModelId } from '../models';
import { NOVA_2_MULTIMODAL_MODEL_ID } from '../models';
import { queryToVectorMarengo3 } from './query-embedding-marengo-3';
import { imageToVectorNova, textToVectorNova } from './query-embedding-nova';

type EmbeddingOption = z.infer<typeof EmbeddingOptionSchema>;
type SearchImageInput = z.infer<typeof SearchImageInputSchema>;
const s3Vectors = s3VectorsClient();

export async function searchVideos(
  query: string | undefined,
  image: SearchImageInput | undefined,
  topK: number,
  poolId: string,
  embeddingModelId: EmbeddingModelId,
  embeddingDimension: number,
  embeddingOption?: EmbeddingOption,
  embeddingScope?: 'clip' | 'asset',
  imageWeight?: number,
) {
  if (!query && !image) {
    throw new ValidationError('Either query or image must be provided');
  }

  console.log(
    `Searching ${describeQuery(query, image)} in pool: ${poolId} using ${embeddingModelId}`,
  );
  console.log(`Building query vector using ${embeddingModelId}...`);

  const queryVector = await buildQueryVector(
    query,
    image,
    embeddingModelId,
    embeddingDimension,
    imageWeight,
  );

  // execute vector search
  console.log('Performing vector search...');

  const bucketName = process.env.S3VECTOR_BUCKET_NAME;
  if (!bucketName) throw new ConfigurationError('Feature not enabled');
  const indexName = poolId;

  const filters: DocumentType[] = [];
  if (embeddingOption) {
    filters.push({ embeddingOption: { $eq: embeddingOption } });
  }
  if (embeddingScope) {
    filters.push({ embeddingScope: { $eq: embeddingScope } });
  }

  const filter: DocumentType | undefined =
    filters.length > 0
      ? filters.length === 1
        ? filters[0]
        : { $and: filters }
      : undefined;

  const searchCommand = new QueryVectorsCommand({
    vectorBucketName: bucketName,
    indexName,
    queryVector: {
      float32: queryVector,
    },
    topK,
    filter,
    returnDistance: true,
    returnMetadata: true,
  });

  const searchResponse = await s3Vectors.send(searchCommand);
  const results = searchResponse.vectors || [];

  console.log(`Found ${results.length} results`);
  const firstResult = results[0];
  if (firstResult) {
    console.log(
      'First result metadata:',
      JSON.stringify(firstResult.metadata, null, 2),
    );
  }

  // format results
  return results.map((result, index) => {
    const metadata = (result.metadata ?? {}) as Record<string, unknown>;
    const startSec = (metadata.startSec as number | undefined) ?? 0;
    const endSec = (metadata.endSec as number | undefined) ?? 0;
    const startTime = formatTime(startSec);
    const endTime = formatTime(endSec);

    let embeddingMetadata: Record<string, unknown> = {};
    try {
      const raw = metadata.embeddingMetadata;
      embeddingMetadata =
        typeof raw === 'string' ? JSON.parse(raw) : (raw ?? {});
    } catch (e) {
      console.warn('Failed to parse embeddingMetadata:', e);
    }

    return {
      rank: index + 1,
      distance: result.distance ?? 0,
      mediaId: (metadata.mediaId as string | undefined) ?? '',
      ownerId: (metadata.ownerId as string | undefined) ?? '',
      poolId: (metadata.poolId as string | undefined) ?? '',
      fileName: (metadata.fileName as string | undefined) ?? '',
      mediaType: (metadata.mediaType as string | undefined) ?? '',
      startTime,
      endTime,
      startSec,
      endSec,
      embeddingMetadata, // Contains (embeddingOption, embeddingScope) if marengo 3.0 is used for embedding
      uploadedAt: (metadata.uploadedAt as string | undefined) ?? '',
      bucket: metadata.bucket as string | undefined,
      objectKey: metadata.objectKey as string | undefined,
      mediaFolder: metadata.mediaFolder as string | undefined,
      extension: metadata.extension as string | undefined,
    };
  });
}

async function buildQueryVector(
  query: string | undefined,
  image: SearchImageInput | undefined,
  embeddingModelId: EmbeddingModelId,
  embeddingDimension: number,
  imageWeight: number | undefined,
): Promise<number[]> {
  if (embeddingModelId !== NOVA_2_MULTIMODAL_MODEL_ID) {
    return queryToVectorMarengo3(query, image, embeddingModelId);
  }

  // Nova has no native text+image fusion; encode separately and average.
  // Both vectors share the same VIDEO_RETRIEVAL semantic space.
  // Promise.all is intentional: a failure in either modality must fail the
  // whole request rather than silently degrading to a single-modality result.
  if (query && image) {
    const [textVector, imageVector] = await Promise.all([
      textToVectorNova(query, embeddingModelId, embeddingDimension),
      imageToVectorNova(image, embeddingModelId, embeddingDimension),
    ]);
    if (textVector.length !== imageVector.length) {
      throw new Error(
        `Nova text/image vector length mismatch: ${textVector.length} vs ${imageVector.length}`,
      );
    }
    const a = imageWeight ?? 0.5;
    return textVector.map((v, i) => (1 - a) * v + a * (imageVector[i] ?? 0));
  }
  if (query)
    return textToVectorNova(query, embeddingModelId, embeddingDimension);
  if (image)
    return imageToVectorNova(image, embeddingModelId, embeddingDimension);

  // Schema-level refine guarantees at least one of query/image, so this is unreachable.
  throw new Error('Either query or image must be provided');
}

function describeQuery(
  query: string | undefined,
  image: SearchImageInput | undefined,
): string {
  if (query && image) return `for: "${query}" + image`;
  if (image) return 'for: image';
  return `for: "${query ?? ''}"`;
}
