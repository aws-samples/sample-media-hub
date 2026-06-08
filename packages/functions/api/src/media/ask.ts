// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { getOwnerIdFromRequest } from '@media-hub/core/api/auth';
import { askVideoQuestion } from '@media-hub/core/api/bedrock/generation/video-qa';
import { GetMedia } from '@media-hub/core/api/dynamodb/media';
import {
  ConfigurationError,
  ValidationError,
} from '@media-hub/core/api/errors';
import { generateS3Key } from '@media-hub/core/api/s3/helper';
import {
  AskVideoRequestSchema,
  AskVideoResponseSchema,
  VideoMetadataSchema,
} from '@media-hub/core/api/schemas';
import { Hono } from 'hono';
import { describeRoute } from 'hono-openapi';
import { validator } from 'hono-openapi/zod';
import type { Bindings } from '../app';
import { generateApiResponses } from '../helpers';

export const MediaAsk = {
  route: route(),
};

function route(): Hono<{ Bindings: Bindings }> {
  const app = new Hono<{ Bindings: Bindings }>();

  return app.post(
    '/:poolId/media/:mediaId/ask',
    describeRoute({
      description: 'Ask a question about the video content',
      validateResponse: true,
      responses: generateApiResponses(
        'Question answered successfully',
        AskVideoResponseSchema,
      ),
    }),
    validator('json', AskVideoRequestSchema),
    async (c) => {
      const bucketName = process.env.APP_BUCKET_NAME;
      if (!bucketName) throw new ConfigurationError('Feature not enabled');
      const ownerId = await getOwnerIdFromRequest(c);
      const poolId = c.req.param('poolId');
      const mediaId = c.req.param('mediaId');
      const { question, conversationHistory } = c.req.valid('json');

      // Get media item
      const media = await GetMedia(poolId, mediaId, ownerId);

      // Check if it's a video file
      if (!media.mediaType.startsWith('video/')) {
        throw new ValidationError('Only video files support Q&A');
      }

      // Generate S3 URI
      const s3Key = generateS3Key(
        ownerId,
        poolId,
        mediaId,
        media.mediaType,
        media.extension,
      );
      const s3Uri = `s3://${bucketName}/${s3Key}`;
      // Parse metadata if available
      const metadata = media.metadata
        ? VideoMetadataSchema.parse(JSON.parse(media.metadata))
        : undefined;

      const result = await askVideoQuestion(
        s3Uri,
        question,
        metadata,
        conversationHistory,
      );
      return c.json(result, 200);
    },
  );
}
