// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { SearchImageInputSchema } from '@media-hub/core/api/schemas';
import type { z } from 'zod';
import { uploadToS3 } from '@/api/s3';
import { getSearchImageUploadUrl } from '@/api/search';

export type SearchImageInput = z.infer<typeof SearchImageInputSchema>;

const MIME_TO_FORMAT: Record<string, SearchImageInput['format']> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

// Bedrock InvokeModel rejects images >5 MB for both Marengo 3.0 and
// Nova multimodal embeddings. Reject early so the user doesn't wait for
// an S3 PUT that will fail at search time.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function uploadSearchImage(file: File): Promise<SearchImageInput> {
  const format = MIME_TO_FORMAT[file.type.toLowerCase()];
  if (!format) {
    throw new Error(`Unsupported image format: ${file.type || 'unknown'}`);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(
      `Image is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max 5 MB.`,
    );
  }

  const { signedUrl, s3Key } = await getSearchImageUploadUrl({ format });
  await uploadToS3(signedUrl, file);
  return { s3Key, format };
}
