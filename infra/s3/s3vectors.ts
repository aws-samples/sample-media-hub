// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { settings } from '../../sst.config';

interface CreateVectorBucketOptions {
  name: string;
}

function createVectorBucket(options: CreateVectorBucketOptions) {
  const accountId = settings.aws.accountId || 'ACCOUNTID_NOT_SET';

  // SSE-KMS requires the S3 Vectors service principal to be granted kms:Decrypt
  // in the key policy; the default key policy does not cover service principals.
  const keyPolicy = aws.iam.getPolicyDocumentOutput({
    statements: [
      {
        sid: 'EnableRoot',
        effect: 'Allow',
        principals: [
          { type: 'AWS', identifiers: [`arn:aws:iam::${accountId}:root`] },
        ],
        actions: ['kms:*'],
        resources: ['*'],
      },
      {
        sid: 'AllowS3VectorsServicePrincipal',
        effect: 'Allow',
        principals: [
          {
            type: 'Service',
            identifiers: ['indexing.s3vectors.amazonaws.com'],
          },
        ],
        actions: ['kms:Decrypt'],
        resources: ['*'],
        conditions: [
          {
            test: 'ArnLike',
            variable: 'aws:SourceArn',
            values: [
              `arn:aws:s3vectors:${settings.aws.region}:${accountId}:bucket/*`,
            ],
          },
          {
            test: 'StringEquals',
            variable: 'aws:SourceAccount',
            values: [accountId],
          },
          {
            test: 'ForAnyValue:StringEquals',
            variable: 'kms:EncryptionContextKeys',
            values: ['aws:s3vectors:arn', 'aws:s3vectors:resource-id'],
          },
        ],
      },
    ],
  });

  const key = new aws.kms.Key(`${options.name}-kms-key`, {
    deletionWindowInDays: 7,
    enableKeyRotation: true,
    rotationPeriodInDays: 90,
    policy: keyPolicy.json,
  });

  const vectorBucket = new aws.s3.VectorsVectorBucket(
    options.name,
    {
      vectorBucketName: options.name,
      encryptionConfigurations: [{ sseType: 'aws:kms', kmsKeyArn: key.arn }],
      forceDestroy: $app.stage !== 'prod',
    },
    { dependsOn: [key] },
  );

  return { vectorBucket, key };
}

const vectors = createVectorBucket({
  name: `${$app.name}-${$app.stage}-vector-bucket`,
});

export const s3VectorsBucket = vectors.vectorBucket;
export const s3VectorsBucketKey = vectors.key;
