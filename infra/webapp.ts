// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { settings } from '../sst.config';
import { appsyncApi } from './appsync-events';
import { cognito } from './cognito';
import { restApiEndpoint } from './lambda';
import { appBucket } from './s3';
import { wafCloudfrontWebAcl } from './waf';

let zone: aws.route53.Zone | undefined;

const domain = fqdn();

// Optional: Link NS
if (domain) {
  zone = new aws.route53.Zone('primary', { name: domain });
  HostWithExternalNS(zone);
}

export const environment = {
  VITE_APP_IDENTITY_POOL_ID: cognito.identityPool.id,
  VITE_APP_USER_POOL_ID: cognito.userPool.id,
  VITE_APP_USER_POOL_CLIENT_ID: cognito.userPoolClient.id,
  VITE_APP_PASSWORDLESS_LOGIN_EMAIL:
    settings.cognito.emailPasswordLessLogin?.toString() ?? 'false',
  VITE_APP_REGION: settings.aws.region,
  VITE_APP_API_URL: restApiEndpoint,
  VITE_APP_EVENT_API_ENDPOINT: $interpolate`${appsyncApi.dns.http}`,
  VITE_APP_BUCKET: appBucket.bucket.name,
  VITE_APP_STAGE: $app.stage,
  VITE_APP_NAME: $app.name,
};

const webAclId: $util.Input<string> | undefined = wafCloudfrontWebAcl().arn;

export const webapp = new sst.aws.StaticSite('webapp', {
  path: 'packages/web',
  build: {
    command: 'bunx --bun vite build',
    output: 'dist',
  },
  transform: {
    cdn: {
      transform: {
        distribution: {
          webAclId,
        },
      },
    },
  },
  dev: {
    directory: 'packages/web',
    command: 'bunx --bun vite',
    autostart: true,
    url: 'http://localhost:5173',
    title: 'Webapp',
  },
  environment,
  domain:
    domain && zone
      ? { name: domain, dns: sst.aws.dns({ zone: zone.zoneId }) }
      : undefined,
  assets: {
    fileOptions: [
      {
        files: ['**/*.svg', '**/*.png', '**/*.woff2', '**/*.woff', '**/*.ico'],
        cacheControl: 'max-age=31536000,public,immutable',
      },
      {
        files: ['**/*.css', '**/*.js'],
        cacheControl: 'max-age=86400,public,immutable',
      },
      {
        files: '**/*.html',
        cacheControl: 'max-age=0,no-cache,no-store,must-revalidate',
      },
    ],
  },
});

/**
 *
 * @returns the complete fqdn where the app is deployed, e.g including subdomain
 */
function fqdn() {
  if (!$dev && settings.domain?.name) {
    return settings.domain.subdomain
      ? `${settings.domain.subdomain}.${settings.domain.name}`
      : settings.domain.name;
  }
  return undefined;
}

/**
 * Optionally links the local zone with an external account hosted zone via NS
 */
function HostWithExternalNS(zone?: aws.route53.Zone) {
  if (!$dev && settings.domain && settings.domain.externalAccount?.nsHosting) {
    // Support to use NS name server on external provider e.g external aws account
    let externalProvider: aws.Provider | undefined;
    if (settings.domain.externalAccount && zone?.nameServers) {
      externalProvider = new aws.Provider('external-aws-provider', {
        region: settings.domain?.externalAccount?.region as aws.Region,
        profile: settings.domain?.externalAccount?.profile,
      });

      const externalZone = aws.route53.getZone(
        {
          name: settings.domain.name,
          privateZone: false,
        },
        { provider: externalProvider },
      );

      if (domain && zone)
        new aws.route53.Record(
          'webapp-external-ns-link',
          {
            zoneId: externalZone.then((zone) => zone.zoneId),
            name: domain,
            type: aws.route53.RecordType.NS,
            ttl: 1800,
            records: zone.nameServers,
          },
          { provider: externalProvider },
        );
    }
  }
}
