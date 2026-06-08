// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { settings } from '../../sst.config';
import { appsyncApi } from '../appsync-events';
import { cognito } from '../cognito';
import { mediaHubTable } from '../ddb-tables';
import { appBucket, s3VectorsBucket, s3VectorsBucketKey } from '../s3';
import { NUM_OF_SQS_RETRY, s3EventsQueue } from '../sqs';

export const restApi = new sst.aws.Function('rest-api', {
  timeout: '15 minutes',
  memory: '512 MB',
  architecture: 'arm64',
  logging: { format: 'text', retention: '1 year' },
  handler: 'packages/functions/api/src/handler.handler',
  transform: {
    function: {
      tracingConfig: { mode: 'PassThrough' },
    },
  },
  url: {
    authorization: 'iam',
    cors: {
      allowOrigins: settings.cors,
      allowMethods: ['GET', 'POST', 'DELETE', 'PUT'],
    },
  },
  environment: {
    APP_BUCKET_NAME: appBucket.bucket.name,
    APP_BUCKET_KEY_ID: appBucket.bucketKey.arn,
    ACCOUNT_ID: settings.aws.accountId ?? '',
    COGNITO_USER_POOL_ID: cognito.userPool.userPoolId,
    APP_SYNC_API_HTTP: $interpolate`${appsyncApi.dns.http}`,
    S3VECTOR_BUCKET_ARN: s3VectorsBucket.vectorBucketArn,
    S3VECTOR_BUCKET_NAME: s3VectorsBucket.vectorBucketName,
    NUM_OF_SQS_RETRY: `${NUM_OF_SQS_RETRY}`,
    BEDROCK_MODELS: JSON.stringify(settings.bedrock?.models ?? {}),
  },
  permissions: [
    {
      actions: ['kms:Decrypt', 'kms:GenerateDataKey'],
      resources: [appBucket.bucketKey.arn, s3VectorsBucketKey.arn],
    },
    {
      actions: [
        'bedrock:InvokeModel',
        'bedrock:StartAsyncInvoke',
        'bedrock:GetAsyncInvoke',
      ],
      resources: [
        `arn:aws:bedrock:*::foundation-model/amazon.nova-sonic-v1:0`,
        `arn:aws:bedrock:*::foundation-model/anthropic.claude-sonnet-4-20250514-v1:0`,
        `arn:aws:bedrock:*::foundation-model/twelvelabs.pegasus-1-2-v1:0`,
        `arn:aws:bedrock:*::foundation-model/us.twelvelabs.pegasus-1-2-v1:0`,
        `arn:aws:bedrock:*::foundation-model/*`,
        `arn:aws:bedrock:${settings.aws.region}:${settings.aws.accountId}:inference-profile/*`,
        `arn:aws:bedrock:${settings.aws.region}:${settings.aws.accountId}:async-invoke/*`,
      ],
    },
    {
      actions: [
        's3:ListBucket',
        's3:GetObject',
        's3:PutObject',
        's3:DeleteObject',
        's3:AbortMultipartUpload',
        's3:ListMultipartUploadParts',
        's3:ListBucketMultipartUploads',
      ],
      resources: [
        appBucket.bucket.arn,
        $interpolate`${appBucket.bucket.arn}/*`,
      ],
    },
    {
      actions: [
        's3vectors:CreateIndex',
        's3vectors:DeleteIndex',
        's3vectors:GetIndex',
        's3vectors:ListIndexes',
        's3vectors:PutVectors',
        's3vectors:GetVectors',
        's3vectors:DeleteVectors',
        's3vectors:ListVectors',
        's3vectors:QueryVectors',
      ],
      resources: [
        s3VectorsBucket.vectorBucketArn,
        $interpolate`${s3VectorsBucket.vectorBucketArn}/*`,
      ],
    },
    {
      actions: ['appsync:connect'],
      resources: [
        $interpolate`arn:aws:appsync:${settings.aws.region}:${settings.aws.accountId}:apis/${appsyncApi.apiId}`,
      ],
    },
    {
      actions: ['appsync:publish', 'appsync:EventPublish'],
      resources: [
        $interpolate`arn:aws:appsync:${settings.aws.region}:${settings.aws.accountId}:apis/${appsyncApi.apiId}/channelNamespace/${$app.name}-${$app.stage}`,
      ],
    },
    {
      actions: [
        'sqs:ReceiveMessage',
        'sqs:DeleteMessage',
        'sqs:GetQueueAttributes',
      ],
      resources: [s3EventsQueue.queue.arn],
    },
  ],
  link: [mediaHubTable, appBucket],
});

const apiInvokePolicyDocument = aws.iam.getPolicyDocumentOutput({
  statements: [
    {
      effect: 'Allow',
      actions: ['lambda:InvokeFunctionUrl', 'lambda:InvokeFunction'],
      resources: [restApi.arn],
    },
  ],
});

const apiInvokePolicy = new aws.iam.Policy('rest-api-function-invoke-policy', {
  policy: apiInvokePolicyDocument.json,
});

new aws.iam.RolePolicyAttachment('rest-api-function-invoke-policy-attach', {
  policyArn: apiInvokePolicy.arn,
  role: cognito.roles.adminRole,
});
