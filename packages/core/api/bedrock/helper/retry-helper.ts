// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { z } from 'zod';
import type { RetryOptionsSchema } from '../../schemas';

type RetryOptions = z.infer<typeof RetryOptionsSchema>;

/**
 * Retry a function with exponential backoff
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options?: RetryOptions,
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 2;
  const initialDelayMs = options?.initialDelayMs ?? 30000;
  const operationName = options?.operationName ?? 'Operation';

  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      const isTimeOut =
        lastError.message?.includes('job timeout') ||
        lastError.message?.includes('timeout');
      if (isTimeOut) {
        console.warn(
          '⚠️  Embedding job timeout error detected - skipping retry',
        );
        throw lastError;
      }

      // Check if it's a input token limit error - don't retry, let caller handle it
      const isTokenLimit =
        lastError.message?.includes('Input token count') ||
        lastError.message?.includes('token');
      if (isTokenLimit) {
        console.warn('⚠️  Token limit error detected - skipping retry');
        throw lastError;
      }

      // 4xx-class errors that won't recover by retrying. Bail out fast so the
      // user doesn't wait through 30s+60s of backoff.
      const isNonRetryable =
        lastError.name === 'ValidationException' ||
        lastError.name === 'AccessDeniedException' ||
        lastError.name === 'NoSuchKey' ||
        lastError.message?.includes('NoSuchKey') ||
        lastError.message?.includes('ValidationException');
      if (isNonRetryable) {
        console.warn(
          `⚠️  Non-retryable error detected (${lastError.name}) - skipping retry`,
        );
        throw lastError;
      }

      const isThrottling =
        lastError.name === 'ThrottlingException' ||
        lastError.message?.includes('throttled');
      if (isThrottling) {
        console.warn(
          `⏱️  ${operationName} throttled (attempt ${attempt + 1}/${maxRetries + 1}) - Rate limit reached`,
        );
      }
      console.error(
        `${operationName} attempt ${attempt + 1} failed:`,
        lastError.message,
      );

      if (attempt < maxRetries) {
        const delay = initialDelayMs * 2 ** attempt;
        console.log(`Retrying in ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw new Error(
    `${operationName} failed after ${maxRetries + 1} attempts: ${lastError?.message}`,
  );
}
