// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { EventProcessingError } from '@media-hub/core/api/errors';
import { processS3Record } from '@media-hub/core/events';
import type { S3Event, S3EventRecord, SQSEvent, SQSRecord } from 'aws-lambda';
import { Hono } from 'hono';
import { describeRoute } from 'hono-openapi';
import type { Bindings } from '../app';
import { generateApiResponses } from '../helpers';

export const Events = {
  route: route(),
};

function route(): Hono<{ Bindings: Bindings }> {
  const app = new Hono<{ Bindings: Bindings }>();
  return app.get(
    '/',
    describeRoute({
      description: 'AWS event handler',
      validateResponse: false,
      responses: generateApiResponses('AWS event is handled'),
    }),
    async (c) => {
      if ('Records' in c.env.event) {
        const event = c.env.event as S3Event | SQSEvent;
        const errors: Error[] = [];

        for (const record of event.Records) {
          try {
            // SQS event
            if (record.eventSource === 'aws:sqs') {
              console.log('Processing SQS Event');
              const sqsRecord = record as SQSRecord;
              const s3Event = JSON.parse(sqsRecord.body) as S3Event;
              for (const s3Record of s3Event.Records) {
                await processS3Record(s3Record);
              }
            }
            // S3 event
            else if (record.eventSource === 'aws:s3') {
              console.log('Processing S3 Event');
              const s3Record = record as S3EventRecord;
              await processS3Record(s3Record);
            } else {
              throw new EventProcessingError(
                `Unsupported event source: ${record.eventSource}`,
              );
            }
          } catch (error) {
            console.error('Failed to process record:', error);
            errors.push(error as Error);
          }
        }

        // If any errors occurred, throw to trigger SQS retry
        if (errors.length > 0) {
          const errorMessages = errors.map((e) => e.message).join('; \n');
          throw new EventProcessingError(
            `Failed to process ${errors.length} record(s): \n ${errorMessages}`,
          );
        }

        return c.json({ message: 'Events processed' }, 200);
      }

      throw new EventProcessingError('Invalid event: Records not found');
    },
  );
}
