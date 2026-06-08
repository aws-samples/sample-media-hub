// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import ipaddr from 'ipaddr.js';
import { settings } from '../sst.config';

const waf = settings.waf;

function validateIps(addresses: string[]) {
  const invalidAddresses = addresses.filter(
    (addr) => !ipaddr.isValidCIDR(addr),
  );
  if (invalidAddresses.length > 0) {
    throw new Error(
      `Invalid CIDR notation found in allowedIps: ${invalidAddresses.join(', ')}\nAWS WAF IPSet requires CIDR format.`,
    );
  }

  const ipv4Addresses = addresses.filter((addr) => {
    const [parsed] = ipaddr.parseCIDR(addr);
    return parsed.kind() === 'ipv4';
  });

  const ipv6Addresses = addresses.filter((addr) => {
    const [parsed] = ipaddr.parseCIDR(addr);
    return parsed.kind() === 'ipv6';
  });

  return { ipv4Addresses, ipv6Addresses };
}

const addresses = waf.allowedIps?.length ? waf.allowedIps : [];

const DEFAULT_RULES: aws.types.input.wafv2.WebAclRule[] = [
  {
    name: 'AWS-AWSManagedRulesCommonRuleSet',
    priority: 200,
    overrideAction: {
      none: {},
    },
    statement: {
      managedRuleGroupStatement: {
        name: 'AWSManagedRulesCommonRuleSet',
        vendorName: 'AWS',
        ruleActionOverrides: [
          {
            name: 'SizeRestrictions_BODY',
            actionToUse: {
              count: {},
            },
          },
        ],
      },
    },
    visibilityConfig: {
      cloudwatchMetricsEnabled: false,
      metricName: 'AWSManagedRulesCommonRuleSet',
      sampledRequestsEnabled: true,
    },
  },
  {
    name: 'AWS-AWSManagedRulesAnonymousIpList',
    priority: 300,
    overrideAction: {
      none: {},
    },
    statement: {
      managedRuleGroupStatement: {
        name: 'AWSManagedRulesAnonymousIpList',
        vendorName: 'AWS',
      },
    },
    visibilityConfig: {
      cloudwatchMetricsEnabled: false,
      metricName: 'AWSManagedRulesAnonymousIpList',
      sampledRequestsEnabled: true,
    },
  },
  {
    name: 'AWS-AWSManagedRulesKnownBadInputsRuleSet',
    priority: 400,
    overrideAction: {
      none: {},
    },
    statement: {
      managedRuleGroupStatement: {
        name: 'AWSManagedRulesKnownBadInputsRuleSet',
        vendorName: 'AWS',
      },
    },
    visibilityConfig: {
      cloudwatchMetricsEnabled: false,
      metricName: 'AWSManagedRulesKnownBadInputsRuleSet',
      sampledRequestsEnabled: true,
    },
  },
  {
    name: 'AWS-AWSManagedRulesAmazonIpReputationList',
    priority: 500,
    overrideAction: {
      none: {},
    },
    statement: {
      managedRuleGroupStatement: {
        name: 'AWSManagedRulesAmazonIpReputationList',
        vendorName: 'AWS',
      },
    },
    visibilityConfig: {
      cloudwatchMetricsEnabled: false,
      metricName: 'AWSManagedRulesAmazonIpReputationList',
      sampledRequestsEnabled: true,
    },
  },
];

// GeoMatch rule
if (settings.waf.allowedCountryCodes?.length) {
  DEFAULT_RULES.push({
    name: 'geo-match',
    priority: 600,
    statement: {
      notStatement: {
        statements: [
          {
            geoMatchStatement: {
              countryCodes: settings.waf.allowedCountryCodes,
            },
          },
        ],
      },
    },
    action: { block: {} },
    visibilityConfig: {
      cloudwatchMetricsEnabled: true,
      metricName: 'geo-match',
      sampledRequestsEnabled: true,
    },
  });
}

// Basic WebAcl
// Validate and separate IPv4 and IPv6 addresses
const { ipv4Addresses, ipv6Addresses } = validateIps(addresses);

const ipv4Set = new aws.wafv2.IpSet(`${$app.name}-${$app.stage}-ipv4-set`, {
  scope: 'REGIONAL',
  description: `${$app.name}-${$app.stage}-ipv4-set`,
  ipAddressVersion: 'IPV4',
  addresses: ipv4Addresses,
});

const ipv6Set = new aws.wafv2.IpSet(`${$app.name}-${$app.stage}-ipv6-set`, {
  scope: 'REGIONAL',
  description: `${$app.name}-${$app.stage}-ipv6-set`,
  ipAddressVersion: 'IPV6',
  addresses: ipv6Addresses,
});

// Lambda function bypass rule for AppSync Event API
function lambdaBypassRule(priority: number): aws.types.input.wafv2.WebAclRule {
  return {
    name: 'LambdaFunctionBypass',
    priority,
    action: {
      allow: {},
    },
    statement: {
      byteMatchStatement: {
        fieldToMatch: {
          singleHeader: {
            name: 'user-agent',
          },
        },
        positionalConstraint: 'STARTS_WITH',
        searchString: 'aws-lambda-nodejs',
        textTransformations: [
          {
            priority: 0,
            type: 'LOWERCASE',
          },
        ],
      },
    },
    visibilityConfig: {
      cloudwatchMetricsEnabled: true,
      sampledRequestsEnabled: true,
      metricName: 'LambdaBypassRule',
    },
  };
}

let rules: $util.Input<$util.Input<aws.types.input.wafv2.WebAclRule>[]> = [];
if (addresses.length) rules.push(allowedIpsRule(ipv4Set.arn, ipv6Set.arn, 100));

// Add Lambda bypass rule with high priority
rules.push(lambdaBypassRule(50));

rules = rules.concat(DEFAULT_RULES);

export const webAcl = new aws.wafv2.WebAcl(
  `${$app.name}-${$app.stage}-web-acl`,
  {
    scope: 'REGIONAL',
    description: `${$app.name}-${$app.stage}-webacl`,
    defaultAction: {
      allow: {},
    },
    visibilityConfig: {
      cloudwatchMetricsEnabled: false,
      sampledRequestsEnabled: true,
      metricName: `${$app.name}-${$app.stage}-metric`,
    },
    rules,
    customResponseBodies: [
      {
        contentType: 'TEXT_HTML',
        content: '<div> Access denied </div>',
        key: 'blockedResponse',
      },
    ],
  },
);

export function allowedIpsRule(
  ipv4SetArn: $util.Input<string>,
  ipv6SetArn: $util.Input<string>,
  priority?: number,
) {
  const rule: aws.types.input.wafv2.WebAclRule = {
    name: 'allowed-ips',
    priority: priority ?? 100,
    statement: {
      notStatement: {
        statements: [
          {
            orStatement: {
              statements: [
                {
                  ipSetReferenceStatement: {
                    arn: ipv4SetArn,
                  },
                },
                {
                  ipSetReferenceStatement: {
                    arn: ipv6SetArn,
                  },
                },
              ],
            },
          },
        ],
      },
    },
    action: {
      block: {
        customResponse: {
          responseCode: 403,
          customResponseBodyKey: 'blockedResponse',
        },
      },
    },
    visibilityConfig: {
      sampledRequestsEnabled: true,
      metricName: 'allowed-ips-metric',
      cloudwatchMetricsEnabled: false,
    },
  };
  return rule;
}

export function wafCloudfrontWebAcl() {
  const awsRegionUsEast1 = new aws.Provider('us-east-1', {
    region: 'us-east-1',
  });

  // Validate and separate IPv4 and IPv6 addresses
  const { ipv4Addresses, ipv6Addresses } = validateIps(addresses);

  const ipv4Set = new aws.wafv2.IpSet(
    'cloudfront-ipv4-set',
    {
      scope: 'CLOUDFRONT',
      description: `${$app.name}-${$app.stage}-ipv4-set`,
      ipAddressVersion: 'IPV4',
      addresses: ipv4Addresses,
    },
    { provider: awsRegionUsEast1 },
  );

  const ipv6Set = new aws.wafv2.IpSet(
    'cloudfront-ipv6-set',
    {
      scope: 'CLOUDFRONT',
      description: `${$app.name}-${$app.stage}-ipv6-set`,
      ipAddressVersion: 'IPV6',
      addresses: ipv6Addresses,
    },
    { provider: awsRegionUsEast1 },
  );

  let rules: $util.Input<$util.Input<aws.types.input.wafv2.WebAclRule>[]> = [];
  if (addresses.length)
    rules.push(allowedIpsRule(ipv4Set.arn, ipv6Set.arn, 100));

  rules = rules.concat(DEFAULT_RULES);

  const webAcl = new aws.wafv2.WebAcl(
    'cloudfront-web-acl',
    {
      scope: 'CLOUDFRONT',
      description: `${$app.name}-${$app.stage}-cloudfront-webacl`,
      defaultAction: {
        allow: {},
      },
      visibilityConfig: {
        cloudwatchMetricsEnabled: false,
        sampledRequestsEnabled: true,
        metricName: `${$app.name}-${$app.stage}-cloudfront-metric`,
      },
      rules,
      customResponseBodies: [
        {
          contentType: 'TEXT_HTML',
          content: '<div> Access denied </div>',
          key: 'blockedResponse',
        },
      ],
    },
    { provider: awsRegionUsEast1 },
  );
  return webAcl;
}
