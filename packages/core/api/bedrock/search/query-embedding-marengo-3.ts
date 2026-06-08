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

type S3MediaSource = {
  s3Location: S3Location;
};

type MarengoQueryInput =
  | { inputType: 'text'; text: { inputText: string } }
  | { inputType: 'image'; image: { mediaSource: S3MediaSource } }
  | {
      inputType: 'text_image';
      text_image: { inputText: string; mediaSource: S3MediaSource };
    };

export async function queryToVectorMarengo3(
  query: string | undefined,
  image: SearchImageInput | undefined,
  modelId: string,
): Promise<number[]> {
  const modelInput = await buildModelInput(query, image);

  return withRetry(
    async () => {
      const command = new InvokeModelCommand({
        modelId,
        body: JSON.stringify(modelInput),
      });

      const response = await bedrockClient.send(command);
      if (!response.body) throw new Error('Bedrock response body is empty');
      const responseBody = JSON.parse(new TextDecoder().decode(response.body));

      if (
        responseBody.data &&
        Array.isArray(responseBody.data) &&
        responseBody.data[0]?.embedding
      ) {
        return responseBody.data[0].embedding as number[];
      }

      throw new Error(
        `Unexpected response format: ${JSON.stringify(responseBody).substring(0, 200)}...`,
      );
    },
    {
      maxRetries: 2,
      initialDelayMs: 30000,
      operationName: `${modelInput.inputType} → vector (Marengo 3.0)`,
    },
  );
}

async function buildModelInput(
  query: string | undefined,
  image: SearchImageInput | undefined,
): Promise<MarengoQueryInput> {
  if (query && !image) {
    return { inputType: 'text', text: { inputText: query } };
  }
  if (!image) {
    // Schema refine + searchVideos guard ensure this is unreachable.
    throw new Error(
      'queryToVectorMarengo3 requires at least one of query or image',
    );
  }

  const mediaSource: S3MediaSource = {
    s3Location: await buildAppBucketS3Location(image.s3Key),
  };
  if (query) {
    return {
      inputType: 'text_image',
      text_image: { inputText: query, mediaSource },
    };
  }
  return { inputType: 'image', image: { mediaSource } };
}
