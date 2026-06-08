// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { settings } from '../../sst.config';
import { cognito } from './../cognito';

type LifecycleRule = aws.types.input.s3.BucketLifecycleConfigurationRule;

interface CreateBucketOptions {
  name: string;
  logAccessBucket: boolean;
  cors?: {
    allowOrigins?: string[];
  };
  extraLifecycleRules?: LifecycleRule[];
}

function createBucket(options: CreateBucketOptions) {
  const bucketKey = new aws.kms.Key(`${options.name}-bucket-kms-key`, {
    deletionWindowInDays: 7,
    enableKeyRotation: true,
    rotationPeriodInDays: 90,
  });

  const bucket = new sst.aws.Bucket(options.name, {
    public: false,
    versioning: true,
    cors: {
      allowHeaders: ['*'],
      allowOrigins: options.cors?.allowOrigins ?? settings.cors,
      allowMethods: ['GET', 'HEAD', 'POST', 'PUT'],
      exposeHeaders: [
        'x-amz-server-side-encryption',
        'x-amz-server-side-encryption-aws-kms-key-id',
        'x-amz-request-id',
        'x-amz-id-2',
        'ETag',
      ],
      maxAge: '3000 seconds',
    },
  });

  new aws.s3.BucketLifecycleConfiguration(`${options.name}-life-cycle-config`, {
    bucket: bucket.nodes.bucket.id,
    rules: [
      {
        id: 'standard-ai',
        status: 'Enabled',
        abortIncompleteMultipartUpload: {
          daysAfterInitiation: 3,
        },
        transitions: [
          {
            storageClass: 'STANDARD_IA',
            days: 30,
          },
        ],
      },
      ...(options.extraLifecycleRules ?? []),
    ],
  });

  new aws.s3.BucketServerSideEncryptionConfiguration(
    `${options.name}-bucket-encryption`,
    {
      bucket: bucket.nodes.bucket.id,
      rules: [
        {
          bucketKeyEnabled: true,
          applyServerSideEncryptionByDefault: {
            kmsMasterKeyId: bucketKey.arn,
            sseAlgorithm: 'aws:kms',
          },
        },
      ],
    },
  );

  if (options.logAccessBucket) {
    const logBucket = new sst.aws.Bucket(`${options.name}-logs`, {
      public: false,
    });

    new aws.s3.BucketOwnershipControls('log-bucket-ownership-control', {
      bucket: logBucket.name,
      rule: { objectOwnership: 'ObjectWriter' },
    });

    new aws.s3.BucketLogging('access-log-bucket-logging', {
      bucket: bucket.name,
      targetBucket: logBucket.nodes.bucket.id,
      targetPrefix: 'log/',
    });
  }
  return { bucket, bucketKey };
}

const grantReadRoleAccessBucket = (
  bucketArn: $util.Input<string>,
  role: $util.Input<string>,
  bucketKeyArn: $util.Input<string>,
) => {
  const policyDoc = aws.iam.getPolicyDocumentOutput({
    statements: [
      {
        effect: 'Allow',
        actions: ['s3:ListBucket', 's3:GetObject'],
        resources: [bucketArn, $interpolate`${bucketArn}/*`],
      },
      {
        effect: 'Allow',
        actions: ['kms:Decrypt'],
        resources: [bucketKeyArn],
        conditions: [
          {
            test: 'StringEquals',
            values: [settings.aws.accountId || 'ACCOUNTID_NOT_SET'],
            variable: 'aws:ResourceAccount',
          },
        ],
      },
    ],
  });
  const policy = new aws.iam.Policy('bucket-policy-admin-role', {
    policy: policyDoc.json,
  });

  new aws.iam.RolePolicyAttachment('bucket-policy-attach-admin-role', {
    role,
    policyArn: policy.arn,
  });
};

export const appBucket = createBucket({
  name: `${$app.name}-${$app.stage}-appbucket`,
  logAccessBucket: true,
  extraLifecycleRules: [
    {
      id: 'expire-search-images',
      status: 'Enabled',
      filter: { prefix: 'search-images/' },
      expiration: { days: 1 },
    },
  ],
});

grantReadRoleAccessBucket(
  appBucket.bucket.arn,
  cognito.roles.adminRole.name,
  appBucket.bucketKey.arn,
);
