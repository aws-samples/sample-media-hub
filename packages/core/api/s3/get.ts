// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';

export async function getS3File(s3Key: string, bucketName: string) {
  const client = new S3Client({
    region: process.env.AWS_REGION,
  });

  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: s3Key,
  });

  const response = await client.send(command);
  const bytes = await response.Body?.transformToByteArray();
  return bytes;
}
