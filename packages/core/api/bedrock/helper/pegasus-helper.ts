// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import type { ZodSchema, z } from 'zod';
import { bedrockRuntimeClient, resolveAccountId } from '../../../aws/clients';
import type { PegasusOptionsSchema } from '../../schemas';
import { getBedrockModel } from '../models';
import { withRetry } from './retry-helper';

const bedrockClient = bedrockRuntimeClient();

// Fallback used when stages.config.bedrock.models.pegasus is not configured.
const PEGASUS_FALLBACK_MODEL_ID = 'us.twelvelabs.pegasus-1-2-v1:0';

type PegasusOptions = z.infer<typeof PegasusOptionsSchema>;

/**
 * Invoke Pegasus model with S3 video and JSON schema response
 */
export async function invokePegasus<T>(
  s3Uri: string,
  prompt: string,
  jsonSchema: {
    name: string;
    schema: Record<string, unknown>;
  },
  zodSchema: ZodSchema<T>,
  options?: PegasusOptions,
): Promise<T> {
  return withRetry(
    async () => {
      const accountId = await resolveAccountId();

      const modelInput = {
        inputPrompt: prompt,
        mediaSource: {
          s3Location: {
            uri: s3Uri,
            bucketOwner: accountId,
          },
        },
        temperature: options?.temperature ?? 0.1,
        maxOutputTokens: options?.maxOutputTokens ?? 4096,
        responseFormat: {
          jsonSchema,
        },
      };

      const command = new InvokeModelCommand({
        modelId: getBedrockModel('pegasus') ?? PEGASUS_FALLBACK_MODEL_ID,
        body: JSON.stringify(modelInput),
      });

      try {
        const response = await bedrockClient.send(command);
        const responseBody = JSON.parse(
          new TextDecoder().decode(response.body),
        );

        // Check if response reached maxOutputTokens
        if (responseBody.finishReason === 'length') {
          throw new Error(
            'Response truncated: maximum ouput token limit reached.',
          );
        }

        let messageText = responseBody.message;

        // Extract first complete JSON object
        if (messageText) {
          let depth = 0;
          const start = messageText.indexOf('{');
          if (start >= 0) {
            for (let i = start; i < messageText.length; i++) {
              if (messageText[i] === '{') depth++;
              else if (messageText[i] === '}') {
                depth--;
                if (depth === 0) {
                  messageText = messageText.substring(start, i + 1);
                  break;
                }
              }
            }
          }
        }

        console.log('Extracted messageText:', messageText);
        const rawData = JSON.parse(messageText);
        console.log('Parsed rawData:', JSON.stringify(rawData));

        // Validate response format
        const parseResult = zodSchema.safeParse(rawData);
        if (!parseResult.success) {
          console.error('Schema validation failed:', parseResult.error.message);
          throw new Error(
            `Invalid response format: ${parseResult.error.message}`,
          );
        }

        return parseResult.data;
      } catch (error) {
        const sdkErr = error as {
          name?: string;
          message?: string;
          $metadata?: { httpStatusCode?: number; requestId?: string };
        };
        console.error('Pegasus invocation error:', {
          errorName: sdkErr.name,
          errorMessage: sdkErr.message,
          errorCode: sdkErr.$metadata?.httpStatusCode,
          requestId: sdkErr.$metadata?.requestId,
        });
        throw error;
      }
    },
    {
      maxRetries: options?.maxRetries ?? 2,
      initialDelayMs: 30000, // 30 seconds for throttling
      operationName: 'Pegasus invocation',
    },
  );
}
