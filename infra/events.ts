// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { restApi } from './lambda/lambda-rest-api';
import { appBucket } from './s3';
import { s3EventsQueue } from './sqs';

// S3 -> SQS
appBucket.bucket.notify({
  notifications: [
    {
      name: 'NewMediaUploadedEvent',
      queue: s3EventsQueue.queue,
      events: [
        's3:ObjectCreated:Put',
        's3:ObjectCreated:Post',
        's3:ObjectCreated:CompleteMultipartUpload',
      ],
      filterPrefix: 'media/',
    },
  ],
});

// SQS -> Lambda
s3EventsQueue.queue.subscribe(restApi.arn, {
  batch: {
    size: 1,
  },
  transform: {
    eventSourceMapping: {
      scalingConfig: {
        maximumConcurrency: 2,
      },
    },
  },
});
