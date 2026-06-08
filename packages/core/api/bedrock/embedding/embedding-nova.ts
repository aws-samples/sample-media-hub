// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import {
  GetAsyncInvokeCommand,
  StartAsyncInvokeCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import {
  bedrockRuntimeClient,
  resolveAccountId,
  s3Client,
} from '../../../aws/clients';
import type {
  AsyncEmbeddingJob,
  S3MediaInfo,
  VideoEmbedding,
} from '../../../types';
import { withRetry } from '..//helper/retry-helper';
import type { EmbeddingModelConfig } from '../models';

const bedrockClient = bedrockRuntimeClient();
const s3 = s3Client();

const CONFIG = {
  MAX_POLL_ATTEMPTS: 84,
  POLL_INTERVAL: 10000,
};

interface SegmentedEmbeddingResult {
  sourceFileUri: string;
  embeddingDimension: 256 | 384 | 1024 | 3072;
  embeddingResults: Array<{
    embeddingType:
      | 'TEXT'
      | 'IMAGE'
      | 'VIDEO'
      | 'AUDIO'
      | 'AUDIO_VIDEO_COMBINED';
    status: 'SUCCESS' | 'FAILURE' | 'PARTIAL_SUCCESS';
    failureReason?: string;
    message?: string;
    outputFileUri?: string;
  }>;
}

export async function embedVideoNova(
  mediaInfo: S3MediaInfo,
  modelConfig: EmbeddingModelConfig,
  embeddingDimension: EmbeddingModelConfig['availableDimensions'][number],
): Promise<VideoEmbedding[]> {
  return withRetry(
    async () => {
      const s3Uri = `s3://${mediaInfo.bucket}/${mediaInfo.objectKey}`;
      console.log(`Starting Nova embedding for: ${s3Uri}`);

      const job = await startNovaEmbeddingJob(
        s3Uri,
        mediaInfo,
        modelConfig,
        embeddingDimension,
      );
      await waitForJobCompletion(job);
      const result = await readSegmentedEmbeddingResult(job);
      const embeddings = await processEmbeddingResults(
        result,
        modelConfig.modelId,
      );

      console.log(
        `Successfully embedded video with Nova: ${mediaInfo.mediaId}`,
      );
      return embeddings;
    },
    {
      maxRetries: 2,
      initialDelayMs: 30000,
      operationName: 'Nova video embedding',
    },
  );
}

async function startNovaEmbeddingJob(
  s3Uri: string,
  mediaInfo: S3MediaInfo,
  modelConfig: EmbeddingModelConfig,
  embeddingDimension: EmbeddingModelConfig['availableDimensions'][number],
): Promise<AsyncEmbeddingJob> {
  const accountId = await resolveAccountId();

  const modelInput = {
    schemaVersion: 'nova-multimodal-embed-v1',
    taskType: 'SEGMENTED_EMBEDDING',
    segmentedEmbeddingParams: {
      embeddingPurpose: 'GENERIC_INDEX',
      embeddingDimension,
      video: {
        format: mediaInfo.extension,
        embeddingMode: 'AUDIO_VIDEO_COMBINED',
        source: {
          s3Location: {
            uri: s3Uri,
            bucketOwner: accountId,
          },
        },
        segmentationConfig: {
          durationSeconds: 10,
        },
      },
    },
  };

  const outputPath = `embeddings/${mediaInfo.ownerId}/${mediaInfo.poolId}/${mediaInfo.mediaId}/nova/`;

  const command = new StartAsyncInvokeCommand({
    modelId: modelConfig.modelId,
    modelInput: modelInput,
    outputDataConfig: {
      s3OutputDataConfig: {
        s3Uri: `s3://${mediaInfo.bucket}/${outputPath}`,
      },
    },
  });

  const response = await bedrockClient.send(command);
  if (!response.invocationArn) {
    throw new Error('Bedrock StartAsyncInvoke returned no invocationArn');
  }
  const invocationArn = response.invocationArn;
  const jobId = invocationArn.split('/').pop();
  if (!jobId) throw new Error(`Cannot extract jobId from ${invocationArn}`);

  console.log(`Nova job started: ${invocationArn}`);

  return {
    invocationArn,
    jobId,
    bucket: mediaInfo.bucket,
    outputPrefix: `${outputPath}${jobId}`,
  };
}

async function waitForJobCompletion(job: AsyncEmbeddingJob): Promise<void> {
  console.log('Waiting for Nova embedding job completion...');

  let attempt = 0;

  while (attempt < CONFIG.MAX_POLL_ATTEMPTS) {
    const command = new GetAsyncInvokeCommand({
      invocationArn: job.invocationArn,
    });
    const response = await bedrockClient.send(command);

    attempt++;
    const elapsedSeconds = attempt * (CONFIG.POLL_INTERVAL / 1000);
    const minutes = Math.floor(elapsedSeconds / 60);
    const seconds = elapsedSeconds % 60;
    const timeStr = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
    console.log(`Nova job status: ${response.status} (${timeStr} elapsed)`);

    if (response.status === 'Completed') {
      console.log('Nova job completed!');
      return;
    }

    if (response.status === 'Failed') {
      throw new Error(`Nova job failed: ${response.failureMessage}`);
    }

    await new Promise((resolve) => setTimeout(resolve, CONFIG.POLL_INTERVAL));
  }

  throw new Error(
    `Nova job timeout after ${CONFIG.MAX_POLL_ATTEMPTS * (CONFIG.POLL_INTERVAL / 1000)}s`,
  );
}

async function readSegmentedEmbeddingResult(
  job: AsyncEmbeddingJob,
): Promise<SegmentedEmbeddingResult> {
  const key = `${job.outputPrefix}/segmented-embedding-result.json`;
  console.log(`Reading result from: s3://${job.bucket}/${key}`);

  const command = new GetObjectCommand({ Bucket: job.bucket, Key: key });
  const response = await s3.send(command);
  const content = await response.Body?.transformToString();

  if (!content) {
    throw new Error('Empty result file from S3');
  }

  return JSON.parse(content);
}

async function processEmbeddingResults(
  result: SegmentedEmbeddingResult,
  modelId: string,
): Promise<VideoEmbedding[]> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const allEmbeddings: VideoEmbedding[] = [];

  for (const embeddingResult of result.embeddingResults) {
    if (embeddingResult.status === 'FAILURE') {
      errors.push(
        `${embeddingResult.embeddingType}: ${embeddingResult.failureReason} - ${embeddingResult.message}`,
      );
      continue;
    }

    if (embeddingResult.status === 'PARTIAL_SUCCESS') {
      warnings.push(
        `${embeddingResult.embeddingType}: ${embeddingResult.message}`,
      );
    }

    if (!embeddingResult.outputFileUri) {
      errors.push(`${embeddingResult.embeddingType}: No output file URI`);
      continue;
    }

    const { embeddings, segmentErrors } = await parseEmbeddingJsonl(
      embeddingResult.outputFileUri,
      modelId,
      embeddingResult.embeddingType,
    );
    allEmbeddings.push(...embeddings);
    warnings.push(...segmentErrors);
  }

  if (errors.length > 0) {
    throw new Error(`Embedding failed:\n${errors.join('\n')}`);
  }

  if (warnings.length > 0) {
    console.warn(`Embedding warnings:\n${warnings.join('\n')}`);
  }

  return allEmbeddings;
}

async function parseEmbeddingJsonl(
  outputFileUri: string,
  modelId: string,
  embeddingType: string,
): Promise<{ embeddings: VideoEmbedding[]; segmentErrors: string[] }> {
  console.log(`Reading embeddings from: ${outputFileUri}`);

  const s3UriMatch = outputFileUri.match(/s3:\/\/([^/]+)\/(.+)/);
  if (!s3UriMatch) {
    throw new Error(`Invalid S3 URI: ${outputFileUri}`);
  }

  const [, bucket, key] = s3UriMatch;

  const command = new GetObjectCommand({ Bucket: bucket, Key: key });
  const response = await s3.send(command);
  const jsonlContent = await response.Body?.transformToString();

  if (!jsonlContent) {
    throw new Error('Empty embeddings file from S3');
  }

  const embeddings: VideoEmbedding[] = [];
  const segmentErrors: string[] = [];

  jsonlContent
    .trim()
    .split('\n')
    .filter((line) => line.trim())
    .forEach((line) => {
      const parsed = JSON.parse(line);

      if (parsed.status === 'FAILURE') {
        const segmentIndex = parsed.segmentMetadata?.segmentIndex ?? 'unknown';
        segmentErrors.push(
          `Segment Index ${segmentIndex} Failed: ${parsed.failureReason} - ${parsed.message}`,
        );
        return;
      }

      const metadata = parsed.segmentMetadata;
      embeddings.push({
        embedding: parsed.embedding,
        startTime: metadata?.segmentStartSeconds ?? 0,
        endTime: metadata?.segmentEndSeconds ?? 0,
        metadata: {
          modelId,
          segmentIndex: metadata?.segmentIndex,
          embeddingType,
        },
      });
    });

  console.log(
    `Parsed ${embeddings.length} Nova embeddings${segmentErrors.length > 0 ? ` (${segmentErrors.length} failed)` : ''}`,
  );

  const sample = embeddings[0];
  if (sample) {
    const firstFewVectors = sample.embedding.slice(0, 5);
    const remainingCount = sample.embedding.length - 5;
    const logSample = {
      embedding: [...firstFewVectors, `...${remainingCount} more items`] as (
        | number
        | string
      )[],
      startTime: sample.startTime,
      endTime: sample.endTime,
      metadata: sample.metadata,
    };
    console.log('Sample Nova embedding:', logSample);
  }

  return { embeddings, segmentErrors };
}
