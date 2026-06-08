// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import type { z } from 'zod';
import { bedrockRuntimeClient } from '../../../aws/clients';
import { buildAppBucketS3Location, type S3Location } from '../../s3/helper';
import type { SearchImageInputSchema } from '../../schemas';
import { withRetry } from '../helper/retry-helper';

const bedrockClient = bedrockRuntimeClient();

type SearchImageInput = z.infer<typeof SearchImageInputSchema>;

type NovaSingleEmbeddingParams =
  | {
      embeddingPurpose: 'VIDEO_RETRIEVAL';
      embeddingDimension: number;
      text: { truncationMode: 'NONE'; value: string };
    }
  | {
      embeddingPurpose: 'VIDEO_RETRIEVAL';
      embeddingDimension: number;
      image: {
        format: SearchImageInput['format'];
        source: { s3Location: S3Location };
      };
    };

export async function textToVectorNova(
  query: string,
  modelId: string,
  embeddingDimension: number,
): Promise<number[]> {
  return invokeNova(
    {
      embeddingPurpose: 'VIDEO_RETRIEVAL',
      embeddingDimension,
      text: { truncationMode: 'NONE', value: query },
    },
    modelId,
    'Text → vector (Nova)',
  );
}

export async function imageToVectorNova(
  image: SearchImageInput,
  modelId: string,
  embeddingDimension: number,
): Promise<number[]> {
  const s3Location = await buildAppBucketS3Location(image.s3Key);

  return invokeNova(
    {
      embeddingPurpose: 'VIDEO_RETRIEVAL',
      embeddingDimension,
      image: {
        format: image.format,
        source: { s3Location },
      },
    },
    modelId,
    'Image → vector (Nova)',
  );
}

async function invokeNova(
  singleEmbeddingParams: NovaSingleEmbeddingParams,
  modelId: string,
  operationName: string,
): Promise<number[]> {
  return withRetry(
    async () => {
      const command = new InvokeModelCommand({
        modelId,
        body: JSON.stringify({
          schemaVersion: 'nova-multimodal-embed-v1',
          taskType: 'SINGLE_EMBEDDING',
          singleEmbeddingParams,
        }),
        contentType: 'application/json',
      });

      const response = await bedrockClient.send(command);
      if (!response.body) throw new Error('Bedrock response body is empty');
      const responseBody = JSON.parse(new TextDecoder().decode(response.body));

      if (
        responseBody.embeddings &&
        Array.isArray(responseBody.embeddings) &&
        responseBody.embeddings[0]?.embedding
      ) {
        return responseBody.embeddings[0].embedding as number[];
      }

      throw new Error(
        `Unexpected Nova response format: ${JSON.stringify(responseBody).substring(0, 200)}...`,
      );
    },
    {
      maxRetries: 2,
      initialDelayMs: 30000,
      operationName,
    },
  );
}
