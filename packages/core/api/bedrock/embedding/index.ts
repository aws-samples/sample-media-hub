// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { S3MediaInfo, VideoEmbedding } from '../../../types';
import { type EmbeddingModelConfig, MARENGO_3_0_MODEL_ID } from '../models';
import { embedVideoMarengo3 } from './embedding-marengo-3';
import { embedVideoNova } from './embedding-nova';

/**
 * Unified embedding function that routes to the appropriate model implementation
 */
export async function embedVideo(
  mediaInfo: S3MediaInfo,
  modelConfig: EmbeddingModelConfig,
  embeddingDimension: number,
): Promise<VideoEmbedding[]> {
  console.log(
    `Embedding video with model: ${modelConfig.displayName} (${modelConfig.modelId})`,
  );

  if (modelConfig.type === 'nova') {
    return embedVideoNova(mediaInfo, modelConfig, embeddingDimension);
  } else if (modelConfig.modelId === MARENGO_3_0_MODEL_ID) {
    return embedVideoMarengo3(mediaInfo, modelConfig);
  }

  throw new Error(`Unsupported embedding model: ${modelConfig.modelId}`);
}
