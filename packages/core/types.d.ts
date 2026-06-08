// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

export interface PublishRequestInput {
  channel: string; // namespace/channel
  events: string[];
}

export interface S3MediaInfo {
  bucket: string;
  objectKey: string;
  poolId: string;
  ownerId: string;
  mediaFolder: string;
  mediaId: string;
  fileName: string;
  extension: string; // jpeg, mp4, etc ...
  mediaType: string; // MIME type image/jpeg, audio/mpeg, video/mp4, etc..
}

export interface AsyncEmbeddingJob {
  invocationArn: string; // arn:aws:bedrock:region:account:async-invoke/jobId
  jobId: string; // Extracted jobId from invocationArn
  bucket: string;
  outputPrefix: string; // Full path including jobId. embeddings/.../<nova | marengo-3>/jobId/
}

export interface VideoEmbedding {
  embedding: number[];
  startTime: number;
  endTime: number;
  metadata?: {
    modelId: string;
    embeddingOption?: string;
    embeddingScope?: string;
    embeddingType?: string;
    segmentIndex?: number;
    [key: string]: unknown;
  };
}

/**
 * Raw embedding item shape returned by Bedrock Marengo / Nova
 * async embedding jobs. Other models may include additional
 * fields, so unknown extras are preserved via index signature.
 */
export interface RawEmbeddingItem {
  embedding: number[];
  startSec?: number;
  endSec?: number;
  embeddingOption?: string;
  embeddingScope?: string;
  segmentIndex?: number;
  [key: string]: unknown;
}

/*
 *  Embedding Metadata for each model
 *  Nova:
 *  metadata: {
 *    modelId: 'amazon.nova-2-multimodal-embeddings-v1:0'
 *    segmentIndex: <Segment_Number>
 *    embeddingType: "TEXT" | "IMAGE" | "VIDEO" | "AUDIO" | "AUDIO_VIDEO_COMBINED"
 *  }
 *
 *  Marengo 3.0:
 *  metadata: {
 *    modelId: 'twelvelabs.marengo-embed-3-0-v1:0'
 *    embeddingOption: "visual" | "audio" | "transcription" | "fused"
 *    embeddingScope: "clip" | "asset"
 *  }
 */
