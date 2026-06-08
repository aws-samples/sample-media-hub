// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { settings } from '../sst.config';
import { mediaHubTable } from './ddb-tables';
import { appBucket } from './s3';

export const localLambda = new sst.x.DevCommand('Server', {
  dev: {
    autostart: true,
    command: 'bun run server',
    title: 'Server',
  },
  link: [mediaHubTable],
  environment: {
    AWS_PROFILE: settings.aws.profile,
    AWS_DEFAULT_REGION: settings.aws.region,
    AWS_REGION: settings.aws.region,
    APP_BUCKET_NAME: appBucket.bucket.name,
    APP_BUCKET_KEY_ID: appBucket.bucketKey.arn,
    DEV_ENV_TEST: 'true',
  },
});
