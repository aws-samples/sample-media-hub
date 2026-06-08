// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { publishMediaEvent } from '@media-hub/core/api/appsync/events';
import { embedVideo } from '@media-hub/core/api/bedrock/embedding';
import { generateMetadata } from '@media-hub/core/api/bedrock/generation/metadata-generation';
import { getModelConfig } from '@media-hub/core/api/bedrock/models';
import { GetMedia, UpdateMediaInfo } from '@media-hub/core/api/dynamodb/media';
import { GetPool } from '@media-hub/core/api/dynamodb/pools';
import { NotFoundError } from '@media-hub/core/api/errors';
import { parseS3MediaEvent } from '@media-hub/core/api/s3/media-processor';
import { saveEmbeddingsToS3Vectors } from '@media-hub/core/api/s3vectors/storage';
import type { ProcessingStepSchema } from '@media-hub/core/api/schemas';
import type { S3EventRecord } from 'aws-lambda';
import type { z } from 'zod';

type ProcessingStep = z.infer<typeof ProcessingStepSchema>;

export async function processS3Record(record: S3EventRecord): Promise<void> {
  const bucket = record.s3.bucket.name;
  const objectKey = decodeURIComponent(
    record.s3.object.key.replace(/\+/g, ' '),
  );

  // Parse S3 media event
  const mediaInfo = parseS3MediaEvent(bucket, objectKey);
  if (!mediaInfo) {
    console.error(`Invalid S3 event: ${bucket}/${objectKey}`);
    return;
  }
  console.log('Parsed media info:', JSON.stringify(mediaInfo, null, 2));

  // Get existing media item
  let existingMedia: Awaited<ReturnType<typeof GetMedia>>;
  try {
    existingMedia = await GetMedia(
      mediaInfo.poolId,
      mediaInfo.mediaId,
      mediaInfo.ownerId,
    );
  } catch (error) {
    // If media not found (deleted), skip processing without retry
    if (error instanceof NotFoundError) {
      console.log(
        `Media ${mediaInfo.mediaId} not found (may be deleted), skipping processing`,
      );
      return;
    }
    throw error;
  }

  const processingState = existingMedia.processingState;

  // Check if already completed
  if (processingState.steps.every((s) => s.status === 'COMPLETED')) {
    console.log(`Media ${mediaInfo.mediaId} is already processed`);
    return;
  }

  // Reuse existing steps
  const steps: ProcessingStep[] = processingState.steps;

  const attemptCount = processingState.attemptCount + 1;
  console.log(`Processing attempt: ${attemptCount}`);

  try {
    // Step 1: s3_uploaded (ensure completed - fallback if frontend API call failed)
    const s3UploadedStep = steps.find((s) => s.name === 's3_uploaded');
    if (s3UploadedStep && s3UploadedStep.status !== 'COMPLETED') {
      s3UploadedStep.status = 'COMPLETED';
    }

    // Step 2: sqs_waiting - Mark as completed when Lambda processing starts
    const sqsWaitingStep = steps.find((s) => s.name === 'sqs_waiting');
    if (sqsWaitingStep && sqsWaitingStep.status !== 'COMPLETED') {
      const timestamp = new Date().toISOString();
      sqsWaitingStep.status = 'COMPLETED';

      await UpdateMediaInfo(
        mediaInfo.poolId,
        mediaInfo.mediaId,
        mediaInfo.ownerId,
        {
          processingState: {
            steps,
            attemptCount,
            lastAttemptAt: timestamp,
          },
        },
      );

      await publishMediaEvent(
        mediaInfo.poolId,
        mediaInfo.mediaId,
        'media.upload.progress',
        {
          fileName: mediaInfo.fileName,
          processingState: {
            steps,
            attemptCount,
            lastAttemptAt: timestamp,
          },
          updatedAt: timestamp,
        },
      );
    }

    // Process only video files
    if (mediaInfo.mediaFolder !== 'videos') {
      console.log(`Skipping non-video file: ${mediaInfo.mediaFolder}`);
      // Mark remaining steps as completed for non-video files
      steps.forEach((step) => {
        if (step.status === 'PENDING') step.status = 'COMPLETED';
      });
      await UpdateMediaInfo(
        mediaInfo.poolId,
        mediaInfo.mediaId,
        mediaInfo.ownerId,
        {
          processingState: {
            steps,
            attemptCount,
            lastAttemptAt: new Date().toISOString(),
          },
        },
      );
    } else {
      // Step 2: embeddings_stored (generate and store)
      const embeddingsStep = steps.find((s) => s.name === 'embeddings_stored');
      if (embeddingsStep && embeddingsStep.status !== 'COMPLETED') {
        console.log(`Starting video processing for: ${mediaInfo.mediaId}`);

        // Get pool's embedding model configuration
        const pool = await GetPool(mediaInfo.poolId, mediaInfo.ownerId);
        const modelConfig = getModelConfig(pool.embeddingModelId);

        // Generate embeddings
        const embeddings = await embedVideo(
          mediaInfo,
          modelConfig,
          pool.embeddingDimension,
        );

        // Save embeddings to S3 Vectors
        await saveEmbeddingsToS3Vectors(mediaInfo, embeddings);

        const timestamp = new Date().toISOString();
        embeddingsStep.status = 'COMPLETED';
        await UpdateMediaInfo(
          mediaInfo.poolId,
          mediaInfo.mediaId,
          mediaInfo.ownerId,
          {
            processingState: {
              steps,
              attemptCount,
              lastAttemptAt: timestamp,
            },
          },
        );

        await publishMediaEvent(
          mediaInfo.poolId,
          mediaInfo.mediaId,
          'media.upload.progress',
          {
            fileName: mediaInfo.fileName,
            processingState: {
              steps,
              attemptCount,
              lastAttemptAt: timestamp,
            },
            updatedAt: timestamp,
          },
        );
      }

      // Step 3: metadata_generated
      const metadataStep = steps.find((s) => s.name === 'metadata_generated');
      if (metadataStep && metadataStep.status !== 'COMPLETED') {
        console.log(`Generating metadata for: ${mediaInfo.mediaId}`);
        const s3Uri = `s3://${bucket}/${objectKey}`;
        const metadata = await generateMetadata(s3Uri);
        const metadataJson = JSON.stringify(metadata);

        const timestamp = new Date().toISOString();
        metadataStep.status = 'COMPLETED';
        await UpdateMediaInfo(
          mediaInfo.poolId,
          mediaInfo.mediaId,
          mediaInfo.ownerId,
          {
            metadata: metadataJson,
            processingState: {
              steps,
              attemptCount,
              lastAttemptAt: timestamp,
            },
          },
        );

        await publishMediaEvent(
          mediaInfo.poolId,
          mediaInfo.mediaId,
          'media.upload.completed',
          {
            fileName: mediaInfo.fileName,
            processingState: {
              steps,
              attemptCount,
              lastAttemptAt: timestamp,
            },
            updatedAt: timestamp,
            metadata: metadataJson,
          },
        );

        console.log(`Successfully processed video: ${mediaInfo.mediaId}`);
      }
    }
  } catch (error) {
    console.error(`Failed to process media ${mediaInfo.mediaId}:`, error);

    // Mark the first pending step as failed (where error occurred)
    const failedStep = steps.find((s) => s.status === 'PENDING');
    if (failedStep) {
      failedStep.status = 'FAILED';
      failedStep.error = (error as Error).message;
    }

    const numOfRetry = parseInt(process.env.NUM_OF_SQS_RETRY || '3', 10);
    const timestamp = new Date().toISOString();
    console.log(
      `Attempt (${attemptCount} out of ${numOfRetry}) failed, return to SQS for retrying`,
    );

    // Revert sqs_waiting to PENDING for retry (only if not final attempt)
    if (attemptCount < numOfRetry) {
      console.log();
      const sqsWaitingStep = steps.find((s) => s.name === 'sqs_waiting');
      if (sqsWaitingStep) {
        sqsWaitingStep.status = 'PENDING';
      }

      await UpdateMediaInfo(
        mediaInfo.poolId,
        mediaInfo.mediaId,
        mediaInfo.ownerId,
        {
          processingState: {
            steps,
            attemptCount,
            lastAttemptAt: timestamp,
          },
        },
      );

      await publishMediaEvent(
        mediaInfo.poolId,
        mediaInfo.mediaId,
        'media.upload.waiting',
        {
          fileName: mediaInfo.fileName,
          processingState: {
            steps,
            attemptCount,
            lastAttemptAt: timestamp,
          },
          updatedAt: timestamp,
        },
      );
    } else {
      console.log(
        `Final attempt (${attemptCount} out of ${numOfRetry}) failed, marking as error`,
      );
      // Final attempt - send error event
      await UpdateMediaInfo(
        mediaInfo.poolId,
        mediaInfo.mediaId,
        mediaInfo.ownerId,
        {
          processingState: {
            steps,
            attemptCount,
            lastAttemptAt: timestamp,
          },
        },
      );

      await publishMediaEvent(
        mediaInfo.poolId,
        mediaInfo.mediaId,
        'media.upload.error',
        {
          fileName: mediaInfo.fileName,
          processingState: {
            steps,
            attemptCount,
            lastAttemptAt: timestamp,
          },
          updatedAt: timestamp,
        },
      );
    }

    // Rethrow to trigger SQS retry
    throw error;
  }
}
