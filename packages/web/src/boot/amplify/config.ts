// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { ResourcesConfig } from 'aws-amplify';
import type { OAuthConfig } from 'aws-amplify/adapter-core/internals';

const oidc: OAuthConfig = import.meta.env.VITE_APP_AUTH_OIDC
  ? (JSON.parse(import.meta.env.VITE_APP_AUTH_OIDC as string) as OAuthConfig)
  : ({
      scopes: ['email', 'openid', 'aws.cognito.signin.user.admin'],
      responseType: 'code',
    } as OAuthConfig);

// v6
const config: ResourcesConfig = {
  Auth: {
    Cognito: {
      // REQUIRED only for Federated Authentication - Amazon Cognito Identity Pool ID
      identityPoolId: import.meta.env.VITE_APP_IDENTITY_POOL_ID,

      // OPTIONAL - Amazon Cognito User Pool ID
      userPoolId: import.meta.env.VITE_APP_USER_POOL_ID,

      // OPTIONAL - Amazon Cognito Web Client ID (26-char alphanumeric string)
      userPoolClientId: import.meta.env.VITE_APP_USER_POOL_CLIENT_ID,
      loginWith: {
        oauth: {
          ...oidc,
        },
      },
    },
  },
  Storage: undefined,
  API: {
    REST: {
      Api: {
        region: import.meta.env.VITE_APP_REGION,
        endpoint:
          (import.meta.env.VITE_APP_HTTP_API_URL as string) ||
          (import.meta.env.VITE_APP_REST_API_URL as string) ||
          '',
      },
    },
    Events: {
      endpoint: `https://${import.meta.env.VITE_APP_EVENT_API_ENDPOINT}/event`,
      region: import.meta.env.VITE_APP_REGION,
      defaultAuthMode: 'iam',
    },
  },
};

export default config;
