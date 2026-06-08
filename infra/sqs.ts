// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

interface CreateQueueOptions {
  name: string;
}
export const NUM_OF_SQS_RETRY = 3;

function createQueue(options: CreateQueueOptions) {
  const deadLetterQueue = new sst.aws.Queue(`${options.name}-dlq`, {
    visibilityTimeout: '5 minutes',
  });

  const queue = new sst.aws.Queue(options.name, {
    delay: '5 seconds',
    dlq: {
      retry: NUM_OF_SQS_RETRY,
      queue: deadLetterQueue.arn,
    },
    visibilityTimeout: '15 minutes',
  });

  return { queue, deadLetterQueue };
}

export const s3EventsQueue = createQueue({
  name: 'S3EventsQueue',
});
