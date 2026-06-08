// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { settings } from '../sst.config';
import { cognito } from './cognito';
import { webAcl } from './waf';

const provider = new awsnative.Provider('awsnative', {
  region: settings.aws.region as $util.Input<aws.Region>,
});

export const appsyncApi = new awsnative.appsync.Api(
  'appsync-events',
  {
    name: `${$app.name}-${$app.stage}-appsync-events`,
    eventConfig: {
      authProviders: [
        {
          authType: 'AWS_IAM',
        },
      ],
      connectionAuthModes: [{ authType: 'AWS_IAM' }],
      defaultPublishAuthModes: [{ authType: 'AWS_IAM' }],
      defaultSubscribeAuthModes: [{ authType: 'AWS_IAM' }],
    },
    tags: [
      {
        key: 'sst:app',
        value: $app.name,
      },
      {
        key: 'sst:stage',
        value: $app.stage,
      },
    ],
  },
  {
    provider,
  },
);

new awsnative.appsync.ChannelNamespace(
  'appsync-event-namespace',
  {
    apiId: appsyncApi.apiId,
    name: `${$app.name}-${$app.stage}`,
    tags: [
      {
        key: 'sst:app',
        value: $app.name,
      },
      {
        key: 'sst:stage',
        value: $app.stage,
      },
    ],
  },
  { provider },
);

new aws.wafv2.WebAclAssociation('appsync-event-waf-association', {
  resourceArn: appsyncApi.apiArn,
  webAclArn: webAcl.arn,
});

// User permissions
const appsyncEventsInvokePolicyDoc = aws.iam.getPolicyDocumentOutput({
  statements: [
    {
      effect: 'Allow',
      actions: ['appsync:connect', 'appsync:EventConnect'],
      resources: [
        $interpolate`arn:aws:appsync:${settings.aws.region}:${settings.aws.accountId}:apis/${appsyncApi.apiId}`,
      ],
    },
    {
      effect: 'Allow',
      actions: [
        'appsync:publish',
        'appsync:subscribe',
        'appsync:EventSubscribe',
      ],
      resources: [
        $interpolate`arn:aws:appsync:${settings.aws.region}:${settings.aws.accountId}:apis/${appsyncApi.apiId}/channelNamespace/${$app.name}-${$app.stage}`,
      ],
    },
  ],
}).json;

new aws.iam.RolePolicy('appsync-events-invoke-policy-admin', {
  role: cognito.roles.adminRole.id,
  policy: appsyncEventsInvokePolicyDoc,
});

new aws.iam.RolePolicy('appsync-events-invoke-policy-user', {
  role: cognito.roles.userRole.id,
  policy: appsyncEventsInvokePolicyDoc,
});
