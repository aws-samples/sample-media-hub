// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import * as https from 'node:https';
import { Sha256 } from '@aws-crypto/sha256-js';
import { defaultProvider } from '@aws-sdk/credential-provider-node';
import { SignatureV4 } from '@smithy/signature-v4';
import { Resource } from 'sst/resource';
import type { z } from 'zod';
import type { PublishRequestInput } from '../../types';
import type { MediaEventDataSchema } from '../schemas';

type MediaEventData = z.infer<typeof MediaEventDataSchema>;

export async function publishNotificationEvent(input: PublishRequestInput) {
  try {
    const service = 'appsync';
    const host = process.env.APP_SYNC_API_HTTP;
    const canonicalURI = '/event';
    const region = process.env.AWS_REGION;

    if (!host || !region) return;

    const options = {
      hostname: host,
      path: canonicalURI,
      method: 'POST',
      headers: {
        Host: host,
        'content-type': 'application/json',
        'User-Agent': 'aws-lambda-nodejs', // WAF bypass identifier
      },
    };

    const signer = new SignatureV4({
      credentials: defaultProvider(),
      region: region,
      service: service,
      sha256: Sha256,
    });

    const signedRequest = await signer.sign({
      method: options.method,
      headers: options.headers,
      hostname: host,
      body: JSON.stringify(input),
      path: canonicalURI,
      protocol: 'https:',
    });

    Object.assign(options.headers, signedRequest.headers);

    return new Promise((resolve, reject) => {
      let body = '';
      const req = https.request(options, (res) => {
        res.on('data', (chunk) => {
          console.log(
            `AppSync Event: ${input.events.join('\n')}, Chunk: ${chunk}`,
          );
          body += chunk;
        });

        res.on('end', () => {
          const statusCode = res.statusCode || 500;
          if (statusCode >= 200 && statusCode <= 299) {
            resolve({
              statusCode: res.statusCode,
              headers: res.headers,
              body: body,
            });
          } else {
            const error = new Error(
              `AppSync Event request error, statusCode: ${statusCode}, body: ${body}`,
            );
            reject(error);
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
        console.error(`AppSync Event request error: ${error.message}`);
      });

      req.write(Buffer.from(JSON.stringify(input)));

      console.log(
        `AppSync Event request body: ${JSON.stringify(input, null, 2)}`,
      );

      req.end();
    });
  } catch (e) {
    console.error('AppSync publishing error', e);
  }
}

export async function publishMediaEvent(
  poolId: string,
  mediaId: string,
  type: string,
  data: MediaEventData,
  source: string = 'media-hub/media',
) {
  const event = {
    id: crypto.randomUUID(),
    source,
    type,
    subject: `pool/${poolId}/media/${mediaId}`,
    time: new Date().toISOString(),
    data,
  };

  // Get app name and stage from SST Resource
  const appName = Resource.App.name;
  const stageName = Resource.App.stage;
  const namespace = `${appName}-${stageName}`;

  // Use poolId as channel name for pool-specific subscriptions
  const publishRequest: PublishRequestInput = {
    channel: `${namespace}/${poolId}`,
    events: [JSON.stringify(event)],
  };

  try {
    await publishNotificationEvent(publishRequest);
    console.log(
      `Published media event to channel ${namespace}/${poolId}: ${type} for ${mediaId}`,
    );
  } catch (error) {
    console.error(`Failed to publish media event for ${mediaId}:`, error);
    throw error;
  }
}
