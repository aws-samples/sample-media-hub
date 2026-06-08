// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { getOwnerIdFromRequest } from '@media-hub/core/api/auth';
import { generateMetadata } from '@media-hub/core/api/bedrock/generation/metadata-generation';
import { GetMedia, UpdateMediaInfo } from '@media-hub/core/api/dynamodb/media';
import {
  ConfigurationError,
  ValidationError,
} from '@media-hub/core/api/errors';
import { generateS3Key } from '@media-hub/core/api/s3/helper';
import { GenerateMetadataResponseSchema } from '@media-hub/core/api/schemas';
import { Hono } from 'hono';
import { describeRoute } from 'hono-openapi';
import type { Bindings } from '../app';
import { generateApiResponses } from '../helpers';

export const MediaMetadata = {
  route: route(),
};

function route(): Hono<{ Bindings: Bindings }> {
  const app = new Hono<{ Bindings: Bindings }>();

  return app.post(
    '/:poolId/media/:mediaId/metadata',
    describeRoute({
      description:
        'Generate video metadata (overview, timeline, insights) using Bedrock Pegasus',
      validateResponse: true,
      responses: generateApiResponses(
        'Metadata generation completed successfully',
        GenerateMetadataResponseSchema,
      ),
    }),
    async (c) => {
      const bucketName = process.env.APP_BUCKET_NAME;
      if (!bucketName) throw new ConfigurationError('Feature not enabled');
      const ownerId = await getOwnerIdFromRequest(c);
      const poolId = c.req.param('poolId');
      const mediaId = c.req.param('mediaId');
      const media = await GetMedia(poolId, mediaId, ownerId);

      // Check if it's a video file
      if (!media.mediaType.startsWith('video/')) {
        throw new ValidationError(
          'Only video files can have metadata generated',
        );
      }

      // Check if media processing is completed
      const allCompleted = media.processingState.steps.every(
        (s) => s.status === 'COMPLETED',
      );
      if (!allCompleted) {
        throw new ValidationError('Media must be fully processed');
      }

      const s3Key = generateS3Key(
        ownerId,
        poolId,
        mediaId,
        media.mediaType,
        media.extension,
      );
      const s3Uri = `s3://${bucketName}/${s3Key}`;
      const metadata = await generateMetadata(s3Uri);
      await UpdateMediaInfo(poolId, mediaId, ownerId, {
        metadata: JSON.stringify(metadata),
      });
      return c.json({ metadata }, 200);
    },
  );
}
