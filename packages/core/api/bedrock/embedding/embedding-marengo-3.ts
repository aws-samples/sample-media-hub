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
  RawEmbeddingItem,
  S3MediaInfo,
  VideoEmbedding,
} from '../../../types';
import { withRetry } from '../helper/retry-helper';
import type { EmbeddingModelConfig } from '../models';

const bedrockClient = bedrockRuntimeClient();
const s3 = s3Client();

const CONFIG = {
  MAX_POLL_ATTEMPTS: 60, // 10 minutes
  POLL_INTERVAL: 10000, // 10 seconds
};

export async function embedVideoMarengo3(
  mediaInfo: S3MediaInfo,
  modelConfig: EmbeddingModelConfig,
): Promise<VideoEmbedding[]> {
  return withRetry(
    async () => {
      const s3Uri = `s3://${mediaInfo.bucket}/${mediaInfo.objectKey}`;
      console.log(`Starting Marengo 3.0 embedding for: ${s3Uri}`);

      const job = await startEmbeddingJob(s3Uri, mediaInfo, modelConfig);
      await waitForJobCompletion(job);
      const embeddings = await parseEmbeddingOutput(job, modelConfig.modelId);

      console.log(
        `Successfully embedded video with Marengo 3.0: ${mediaInfo.mediaId}`,
      );
      return embeddings;
    },
    {
      maxRetries: 2,
      initialDelayMs: 30000,
      operationName: 'Marengo 3.0 video embedding',
    },
  );
}

async function startEmbeddingJob(
  s3Uri: string,
  mediaInfo: S3MediaInfo,
  modelConfig: EmbeddingModelConfig,
): Promise<AsyncEmbeddingJob> {
  const accountId = await resolveAccountId();

  const modelInput = {
    inputType: 'video',
    video: {
      mediaSource: {
        s3Location: {
          uri: s3Uri,
          bucketOwner: accountId,
        },
      },
      segmentation: {
        method: 'dynamic',
        dynamic: {
          minDurationSec: 5,
        },
      },
      ...(modelConfig.embeddingOptions && {
        embeddingOption: [...modelConfig.embeddingOptions],
      }),
      ...(modelConfig.embeddingScopes && {
        embeddingScope: [...modelConfig.embeddingScopes],
      }),
      // Emit both per-modality vectors and a fused vector. The fused vector is
      // what `inputType: text_image` queries should be matched against —
      // without it, text+image queries would have no compatible target space.
      // Requires >=2 entries in embeddingOption (we pass all 3).
      embeddingType: ['separate_embedding', 'fused_embedding'],
    },
  };

  const outputPath = `embeddings/${mediaInfo.ownerId}/${mediaInfo.poolId}/${mediaInfo.mediaId}/marengo-3/`;

  console.log('Marengo 3.0 modelInput:', JSON.stringify(modelInput, null, 2));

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

  console.log(`Marengo 3.0 job started: ${invocationArn}`);

  return {
    invocationArn,
    jobId,
    bucket: mediaInfo.bucket,
    outputPrefix: `${outputPath}${jobId}`,
  };
}

async function waitForJobCompletion(job: AsyncEmbeddingJob): Promise<void> {
  console.log('Waiting for Marengo 3.0 embedding job completion...');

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

    console.log(
      `Marengo 3.0 job status: ${response.status} (${timeStr} elapsed)`,
    );

    if (response.status === 'Completed') {
      console.log('Marengo 3.0 job completed!');
      return;
    }

    if (response.status === 'Failed') {
      throw new Error(`Marengo 3.0 job failed: ${response.failureMessage}`);
    }

    await new Promise((resolve) => setTimeout(resolve, CONFIG.POLL_INTERVAL));
  }

  throw new Error(
    `Marengo 3.0 job timeout after ${CONFIG.MAX_POLL_ATTEMPTS * (CONFIG.POLL_INTERVAL / 1000)}s`,
  );
}

async function parseEmbeddingOutput(
  job: AsyncEmbeddingJob,
  modelId: string,
): Promise<VideoEmbedding[]> {
  const key = `${job.outputPrefix}/output.json`;
  console.log(`Reading Marengo 3.0 output from: s3://${job.bucket}/${key}`);

  const command = new GetObjectCommand({ Bucket: job.bucket, Key: key });
  const response = await s3.send(command);
  const jsonContent = await response.Body?.transformToString();

  if (!jsonContent) {
    throw new Error('Empty response from S3');
  }

  const parsed = JSON.parse(jsonContent);
  const rawEmbeddings = parsed.data;

  if (!Array.isArray(rawEmbeddings)) {
    throw new Error(`Expected array but got: ${typeof rawEmbeddings}`);
  }

  const embeddings: VideoEmbedding[] = (
    rawEmbeddings as RawEmbeddingItem[]
  ).map((item) => ({
    embedding: item.embedding,
    startTime: item.startSec ?? 0,
    endTime: item.endSec ?? 0,
    metadata: {
      modelId,
      ...(item.embeddingOption && { embeddingOption: item.embeddingOption }),
      ...(item.embeddingScope && { embeddingScope: item.embeddingScope }),
    },
  }));

  const optionCounts = new Map<string, number>();
  for (const e of embeddings) {
    const opt = e.metadata?.embeddingOption;
    const keys = Array.isArray(opt) ? opt : opt ? [opt] : ['<none>'];
    for (const k of keys) optionCounts.set(k, (optionCounts.get(k) ?? 0) + 1);
  }
  console.log(
    `Parsed ${embeddings.length} Marengo 3.0 embeddings`,
    Object.fromEntries(optionCounts),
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
    console.log('Sample Marengo 3.0 embedding:', logSample);
  }

  return embeddings;
}
