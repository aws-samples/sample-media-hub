// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { settings } from '../../sst.config';
import { CreateAdministratorRole } from './administrator';
import { CreateUserRole } from './user';

export function CreateRoleAndGroups(
  userPool: awsnative.cognito.UserPool,
  identityPool: aws.cognito.IdentityPool,
) {
  const assumeRolePolicy = aws.iam.getPolicyDocumentOutput({
    statements: [
      {
        effect: 'Allow',
        principals: [
          {
            type: 'Federated',
            identifiers: ['cognito-identity.amazonaws.com'],
          },
        ],
        actions: ['sts:AssumeRoleWithWebIdentity', 'sts:TagSession'],
        conditions: [
          {
            test: 'StringEquals',
            variable: 'cognito-identity.amazonaws.com:aud',
            values: [identityPool.id],
          },
          {
            test: 'ForAnyValue:StringLike',
            variable: 'cognito-identity.amazonaws.com:amr',
            values: ['authenticated'],
          },
        ],
      },
      {
        effect: 'Allow',
        principals: [
          {
            type: 'AWS',
            identifiers: [`arn:aws:iam::${settings.aws.accountId}:root`],
          },
        ],
        actions: ['sts:AssumeRole'],
      },
    ],
  });

  // Default authenticated role used as the fallback when no role-mapping
  const authRole = new aws.iam.Role('identity-pool-auth-role', {
    name: `${$app.name}-${$app.stage}-identity-pool-auth-role`,
    assumeRolePolicy: assumeRolePolicy.json,
  });

  const adminRole = CreateAdministratorRole(assumeRolePolicy, userPool.arn);
  const userRole = CreateUserRole(assumeRolePolicy, userPool.arn);

  const adminGroup = CreateGroup(userPool, adminRole, 'administrator-group');
  const userGroup = CreateGroup(userPool, userRole, 'user-group');

  return {
    adminRole,
    adminGroup,
    userRole,
    userGroup,
    authRole,
  };
}

export function CreateEmailDomainValidatorLambda() {
  const lambda = new sst.aws.Function('cognito-domain-email-validator', {
    handler:
      'packages/functions/cognito-authorizer/src/pre-auth-with-domain.handler',
    timeout: '10 seconds',
    environment: {
      EMAIL_DOMAINS: JSON.stringify(['amazon.co.jp', 'amazon.com']),
    },
  });
  return lambda;
}

function CreateGroup(
  userPool: awsnative.cognito.UserPool,
  role: aws.iam.Role,
  name: string,
) {
  return new aws.cognito.UserGroup(`${name}-group`, {
    name,
    userPoolId: userPool.id,
    roleArn: role.arn,
  });
}
