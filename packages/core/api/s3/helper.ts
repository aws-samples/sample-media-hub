// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import { resolveAccountId, s3Client } from '../../aws/clients';
import { ConfigurationError } from '../errors';

export type S3Location = {
  uri: string;
  bucketOwner: string;
};

/**
 * Build the `s3Location` shape Bedrock InvokeModel APIs accept,
 * scoped to APP_BUCKET_NAME. Used by query-side embedding modules.
 */
export async function buildAppBucketS3Location(
  s3Key: string,
): Promise<S3Location> {
  const bucketName = process.env.APP_BUCKET_NAME;
  if (!bucketName) throw new ConfigurationError('APP_BUCKET_NAME not set');
  const accountId = await resolveAccountId();
  return {
    uri: `s3://${bucketName}/${s3Key}`,
    bucketOwner: accountId,
  };
}

export const generateS3Key = (
  ownerId: string,
  poolId: string,
  mediaId: string,
  mediaType: string,
  extension: string,
): string => {
  const folder = mediaType.startsWith('video/')
    ? 'videos'
    : mediaType.startsWith('image/')
      ? 'images'
      : mediaType.startsWith('audio/')
        ? 'audios'
        : 'others';

  return `media/${ownerId}/${poolId}/${folder}/${mediaId}.${extension}`;
};

export const isAllowedExtension = (
  extension: string,
  mediaType: 'VIDEO' | 'IMAGE' | 'AUDIO',
) => {
  let allowed: string[] = [];
  if (mediaType === 'VIDEO') {
    // Supported by Nova, Marengo 3.0, and Marengo 2.7
    allowed = ['mp4', 'mov', 'mkv', 'webm', 'flv', 'mpeg', 'mpg', 'wmv', '3gp'];
  }
  // Image and audio are temporarily disabled
  // if (mediaType === 'IMAGE') {
  //   allowed = ['jpeg', 'png', 'webp', 'gif']
  // }
  // if (mediaType === 'AUDIO') {
  //   allowed = ['mp3', 'wav', 'aac', 'flac', 'ogg', 'm4a']
  // }

  return allowed.includes(extension);
};

export async function deleteS3Object(
  bucketName: string,
  key: string,
): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: bucketName,
    Key: key,
  });
  await s3Client().send(command);
}

export async function deleteS3Prefix(
  bucketName: string,
  prefix: string,
): Promise<void> {
  let continuationToken: string | undefined;

  do {
    const listCommand = new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: prefix,
      ContinuationToken: continuationToken,
    });
    const listedObjects = await s3Client().send(listCommand);

    if (listedObjects.Contents && listedObjects.Contents.length > 0) {
      const deleteCommand = new DeleteObjectsCommand({
        Bucket: bucketName,
        Delete: {
          Objects: listedObjects.Contents.map(({ Key }) => ({ Key })),
        },
      });
      await s3Client().send(deleteCommand);
    }

    continuationToken = listedObjects.NextContinuationToken;
  } while (continuationToken);
}
