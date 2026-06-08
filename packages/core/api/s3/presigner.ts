// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import {
  GetObjectCommand,
  PutObjectCommand,
  ServerSideEncryption,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { s3Client } from '../../aws/clients';

const client = s3Client();

export const presignedUrl = async ({
  s3Key,
  bucketName,
  kmsKeyId,
  expiresIn = 3600,
}: {
  s3Key: string;
  bucketName: string;
  kmsKeyId?: string;
  expiresIn?: number;
}) => {
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: s3Key,
    SSEKMSKeyId: kmsKeyId,
    ServerSideEncryption: ServerSideEncryption.aws_kms,
  });
  const signedUrl = await getSignedUrl(client, command, {
    expiresIn,
    hoistableHeaders: new Set([
      'x-amz-server-side-encryption',
      'x-amz-server-side-encryption-aws-kms-key-id',
    ]),
  });
  const res = { signedUrl };
  return res;
};

export const presignedDownloadUrl = async ({
  s3Key,
  bucketName,
  expiresIn = 3600,
  range,
}: {
  s3Key: string;
  bucketName: string;
  expiresIn?: number;
  range?: string; // e.g., "bytes=0-1023" for partial download
}) => {
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: s3Key,
    Range: range,
  });

  const signedUrl = await getSignedUrl(client, command, {
    expiresIn,
    hoistableHeaders: new Set([
      'x-amz-server-side-encryption',
      'x-amz-server-side-encryption-aws-kms-key-id',
    ]),
  });
  return { signedUrl };
};
