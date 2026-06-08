// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { publishMediaEvent } from '@media-hub/core/api/appsync/events';
import { getOwnerIdFromRequest } from '@media-hub/core/api/auth';
import {
  CreateMedia,
  GetMedia,
  UpdateMediaInfo,
} from '@media-hub/core/api/dynamodb/media';
import {
  ConfigurationError,
  NotFoundError,
  ValidationError,
} from '@media-hub/core/api/errors';
import {
  generateS3Key,
  isAllowedExtension,
} from '@media-hub/core/api/s3/helper';
import {
  presignedDownloadUrl,
  presignedUrl,
} from '@media-hub/core/api/s3/presigner';
import {
  MediaDownloadUrlResponse,
  MediaUploadUrlInput,
  MediaUploadUrlResponse,
} from '@media-hub/core/api/schemas';
import { Hono } from 'hono';
import { describeRoute } from 'hono-openapi';
import { validator } from 'hono-openapi/zod';
import type { Bindings } from '../app';
import { generateApiResponses } from '../helpers';

export const S3Api = {
  route: route(),
};

function route(): Hono<{ Bindings: Bindings }> {
  const app = new Hono<{ Bindings: Bindings }>();
  return app
    .post(
      'media/upload-url',
      describeRoute({
        description: 'Generate a presigned URL for file upload',
        validateResponse: true,
        responses: generateApiResponses(
          'A presigned URL is generated to upload media files',
          MediaUploadUrlResponse,
        ),
      }),
      validator('json', MediaUploadUrlInput, (result, _c) => {
        if (!result.success) {
          throw new ValidationError('Invalid input');
        }
        const { filename, mediaType } = result.data;
        const extension = filename.split('.').pop()?.toLowerCase();

        if (!extension) {
          throw new ValidationError('Invalid filename');
        }

        const mediaTypeCategory = mediaType.startsWith('video/')
          ? 'VIDEO'
          : mediaType.startsWith('image/')
            ? 'IMAGE'
            : 'AUDIO';

        if (!isAllowedExtension(extension, mediaTypeCategory)) {
          throw new ValidationError('File type not allowed');
        }
      }),
      async (c) => {
        const bucketName = process.env.APP_BUCKET_NAME;
        if (!bucketName) {
          throw new ConfigurationError('Feature not enabled');
        }
        const { filename, poolId, mediaType } = c.req.valid('json');
        const mediaId = crypto.randomUUID();
        const ownerId = await getOwnerIdFromRequest(c);

        // Extract original filename without extension
        const originalFileName = filename.split('.').slice(0, -1).join('.');
        const extension = filename.split('.').pop()?.toLowerCase() || '';
        const s3Key = generateS3Key(
          ownerId,
          poolId,
          mediaId,
          mediaType,
          extension,
        );

        // Create media record in DynamoDB
        const mediaInfo = await CreateMedia({
          bucket: bucketName,
          objectKey: s3Key,
          poolId,
          ownerId,
          mediaFolder: mediaType.startsWith('video/')
            ? 'videos'
            : mediaType.startsWith('image/')
              ? 'images'
              : 'audios',
          mediaId,
          fileName: originalFileName,
          extension,
          mediaType,
        });

        if (!mediaInfo) {
          throw new Error('Failed to create media record');
        }

        const response = await presignedUrl({
          s3Key,
          bucketName,
          expiresIn: 3600,
          kmsKeyId: process.env.APP_BUCKET_KEY_ID || undefined,
        });

        return c.json({ ...response, mediaId, mediaItem: mediaInfo }, 200);
      },
    )

    .get(
      '/media/:poolId/:mediaId/download-url',
      describeRoute({
        description: 'Get download URL for media',
        validateResponse: true,
        responses: generateApiResponses(
          'Download URL generated successfully',
          MediaDownloadUrlResponse,
        ),
      }),
      async (c) => {
        const bucketName = process.env.APP_BUCKET_NAME;
        if (!bucketName) {
          throw new ConfigurationError('Feature not enabled');
        }
        const ownerId = await getOwnerIdFromRequest(c);
        const poolId = c.req.param('poolId');
        const mediaId = c.req.param('mediaId');
        const range = c.req.query('range');

        // Get media info to get extension and mediaType
        const media = await GetMedia(poolId, mediaId, ownerId);
        if (!media) {
          throw new NotFoundError('Media');
        }

        const s3Key = generateS3Key(
          ownerId,
          poolId,
          mediaId,
          media.mediaType,
          media.extension,
        );
        const response = await presignedDownloadUrl({
          s3Key,
          bucketName,
          range,
          expiresIn: 43200, // 12 hours
        });

        return c.json(response, 200);
      },
    )

    .put(
      '/media/:poolId/:mediaId/upload-completed',
      describeRoute({
        description: 'Notify S3 upload completion',
        validateResponse: false,
        responses: generateApiResponses('S3 upload completion notified'),
      }),
      async (c) => {
        const ownerId = await getOwnerIdFromRequest(c);
        const poolId = c.req.param('poolId');
        const mediaId = c.req.param('mediaId');

        const media = await GetMedia(poolId, mediaId, ownerId);
        if (!media) {
          throw new NotFoundError('Media');
        }

        const steps = media.processingState.steps;
        const s3UploadedStep = steps.find((s) => s.name === 's3_uploaded');
        const sqsWaitingStep = steps.find((s) => s.name === 'sqs_waiting');

        // Only update if s3_uploaded is not completed AND sqs_waiting is not completed
        // (If sqs_waiting is already completed, Lambda has already started processing)
        if (
          s3UploadedStep &&
          s3UploadedStep.status !== 'COMPLETED' &&
          sqsWaitingStep &&
          sqsWaitingStep.status !== 'COMPLETED'
        ) {
          const timestamp = new Date().toISOString();
          s3UploadedStep.status = 'COMPLETED';

          await UpdateMediaInfo(poolId, mediaId, ownerId, {
            processingState: {
              steps,
              attemptCount: media.processingState.attemptCount,
              lastAttemptAt: timestamp,
            },
          });

          await publishMediaEvent(poolId, mediaId, 'media.upload.waiting', {
            fileName: media.fileName,
            processingState: {
              steps,
              attemptCount: media.processingState.attemptCount,
              lastAttemptAt: timestamp,
            },
            updatedAt: timestamp,
          });
        }

        return c.json({ message: 'Upload completion notified' }, 200);
      },
    );
}
