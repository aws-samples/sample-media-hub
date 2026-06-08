// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

// Model ID constants
export const NOVA_2_MULTIMODAL_MODEL_ID =
  'amazon.nova-2-multimodal-embeddings-v1:0' as const;
export const MARENGO_3_0_MODEL_ID =
  'twelvelabs.marengo-embed-3-0-v1:0' as const;

/**
 * Bedrock Embedding Models Configuration
 *
 * Centralized configuration for all embedding models.
 * To add a new model, add an entry here.
 */
export interface EmbeddingModelConfig {
  modelId: string;
  displayName: string;
  availableDimensions: readonly number[];
  defaultDimension: number;
  type: 'marengo' | 'nova';
  // Modalities passed to the indexer's `embeddingOption` field.
  // Marengo: visual/audio/transcription only. The 'fused' value is emitted
  // separately via embeddingType=fused_embedding and is NOT a valid input here.
  embeddingOptions?: readonly string[];
  // Distinct values that may appear on indexed records' metadata (UI filter
  // candidates). Includes 'fused' for Marengo when fused_embedding is indexed.
  filterableEmbeddingOptions?: readonly string[];
  embeddingScopes?: readonly ('clip' | 'asset')[];
  inferenceProfileId?: string;
}

export const EMBEDDING_MODELS = {
  [NOVA_2_MULTIMODAL_MODEL_ID]: {
    modelId: NOVA_2_MULTIMODAL_MODEL_ID,
    displayName: 'Nova Multimodal',
    availableDimensions: [3072, 1024, 384, 256] as const,
    defaultDimension: 3072,
    type: 'nova' as const,
  },
  [MARENGO_3_0_MODEL_ID]: {
    modelId: MARENGO_3_0_MODEL_ID,
    displayName: 'Marengo 3.0',
    availableDimensions: [512] as const,
    defaultDimension: 512,
    type: 'marengo' as const,
    embeddingOptions: ['visual', 'audio', 'transcription'] as const,
    filterableEmbeddingOptions: [
      'visual',
      'audio',
      'transcription',
      'fused',
    ] as const,
    embeddingScopes: ['clip', 'asset'] as const,
  },
} as const;

export type EmbeddingModelId = keyof typeof EMBEDDING_MODELS;

export function getModelConfig(
  modelId: EmbeddingModelId,
): EmbeddingModelConfig {
  return EMBEDDING_MODELS[modelId] as EmbeddingModelConfig;
}

export function getAllModels(): EmbeddingModelConfig[] {
  return Object.values(EMBEDDING_MODELS) as EmbeddingModelConfig[];
}

export function isValidModelId(modelId: string): modelId is EmbeddingModelId {
  return modelId in EMBEDDING_MODELS;
}

export function getModelDisplayName(modelId: string): string {
  if (isValidModelId(modelId)) {
    return EMBEDDING_MODELS[modelId].displayName;
  }
  return 'Unknown';
}

/**
 * Returns the per-purpose Bedrock model IDs configured for this stage.
 * Sourced from the BEDROCK_MODELS env var (JSON-encoded object), which the
 * infra layer populates from `infraConfig.bedrock.models` in stages.config.ts.
 */
export function getBedrockModels(): Record<string, string> {
  const raw = process.env.BEDROCK_MODELS;
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
    return {};
  } catch {
    return {};
  }
}

/**
 * Returns the Bedrock model ID for a given purpose, or undefined if not
 * configured for the current stage.
 */
export function getBedrockModel(purpose: string): string | undefined {
  return getBedrockModels()[purpose];
}
