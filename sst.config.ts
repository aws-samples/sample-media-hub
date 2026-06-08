// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./.sst/platform/config.d.ts" />
import type { infraConfig } from './infra/types';

export let settings: infraConfig;

export default $config({
  async app(input) {
    const { stages } = await import('./stages.config');
    settings = stages[input?.stage as keyof typeof stages];

    if (!settings) throw Error('Unknown stage or not configured');

    return {
      name: settings.appName,
      removal: input?.stage === 'prod' ? 'retain' : 'remove',
      protect: ['prod'].includes(input?.stage),
      home: 'aws',

      providers: {
        aws: {
          profile: settings.aws.profile,
          region: settings.aws.region as aws.Region,
        },
        'aws-native': {
          version: '1.24.0',
          region: settings.aws.region as aws.Region,
        },
        awsx: {
          version: '2.21.1',
          region: settings.aws.region as aws.Region,
        },
      },
    };
  },
  async run() {
    const { stages } = await import('./stages.config');

    settings = stages[$app.stage as keyof typeof stages];
    if (!settings) throw Error('Unknown stage or not configured');

    // Get basic account info
    const current = aws.getCallerIdentity({});

    // Update settings for deployment
    settings.aws.accountId = await current.then((current) => current.accountId);
    settings.aws.accountArn = await current.then((current) => current.arn);

    // Link configurable
    sst.Linkable.wrap(sst.aws.Dynamo, (table) => ({
      properties: [
        {
          name: table.name,
          nodes: table.nodes,
          arn: table.arn,
          urn: table.urn,
        },
      ],
      include: [
        sst.aws.permission({
          actions: [
            'dynamodb:GetItem',
            'dynamodb:GetRecords',
            'dynamodb:Query',
            'dynamodb:Scan',
            'dynamodb:BatchGetItem',
            'dynamodb:BatchWriteItem',
            'dynamodb:PutItem',
            'dynamodb:UpdateItem',
            'dynamodb:DeleteItem',
          ],
          resources: [table.arn, $interpolate`${table.arn}/index/*`],
        }),
      ],
    }));

    // Deploy
    const infra = await import('./infra/index');

    return {
      ...infra.environment,
      API_URL: infra.restApiEndpoint,
    };
  },
});
