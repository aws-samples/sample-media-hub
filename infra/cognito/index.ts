// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { settings } from '../../sst.config';
import { webAcl } from '../waf';
import {
  CreateEmailDomainValidatorLambda,
  CreateRoleAndGroups,
} from './helpers';

/**
 * Creates default user, roles and groups with different roles
 * Creates the admin user mapped to the Administrators groups and role
 * Allows for password-less login
 *
 * @returns
 */
function Cognito() {
  let lambdaConfig:
    | awsnative.types.input.cognito.UserPoolLambdaConfigArgs
    | undefined;
  let preAuthenticationLambda: sst.aws.Function | undefined;
  let allowedFirstAuthFactors = ['PASSWORD'];

  if (settings.cognito.emailPasswordLessLogin) {
    preAuthenticationLambda = CreateEmailDomainValidatorLambda();
    allowedFirstAuthFactors = ['EMAIL_OTP', 'PASSWORD'];
    lambdaConfig = {
      preAuthentication: preAuthenticationLambda.arn,
      preSignUp: preAuthenticationLambda.arn,
    };
  }

  const userPool = new awsnative.cognito.UserPool('user-pool', {
    userPoolAddOns: {
      advancedSecurityMode: 'ENFORCED',
    },
    lambdaConfig,
    policies: {
      signInPolicy: {
        allowedFirstAuthFactors,
      },
      passwordPolicy: {
        minimumLength: 8,
        requireNumbers: true,
        requireSymbols: true,
        requireUppercase: true,
      },
    },
    usernameAttributes: ['email'],
    autoVerifiedAttributes: ['email'],
    userAttributeUpdateSettings: {
      attributesRequireVerificationBeforeUpdate: ['email'],
    },
    accountRecoverySetting: {
      recoveryMechanisms: [
        {
          name: 'verified_email',
          priority: 1,
        },
      ],
    },
  });

  const userPoolClient = new aws.cognito.UserPoolClient('web-client', {
    userPoolId: userPool.id,
    explicitAuthFlows: [
      'ALLOW_REFRESH_TOKEN_AUTH',
      'ALLOW_USER_SRP_AUTH',
      'ALLOW_USER_AUTH',
    ],
  });

  const identityPool = new aws.cognito.IdentityPool('identity-pool', {
    identityPoolName: `${$app.name}-${$app.stage}-identity-pool`,
    allowUnauthenticatedIdentities: false,
    cognitoIdentityProviders: [
      {
        clientId: userPoolClient.id,
        providerName: $interpolate`cognito-idp.${settings.aws.region}.amazonaws.com/${userPool.id}`,
      },
    ],
  });

  const { adminRole, adminGroup, userRole, userGroup, authRole } =
    CreateRoleAndGroups(userPool, identityPool);

  const identityProvider = $interpolate`cognito-idp.${settings.aws.region}.amazonaws.com/${userPool.id}:${userPoolClient.id}`;

  new aws.cognito.IdentityPoolRoleAttachment(
    'IdentityPoolRoleAttachmentResource',
    {
      identityPoolId: identityPool.id,
      roles: {
        authenticated: authRole.arn,
      },
      roleMappings: [
        {
          identityProvider,
          type: 'Token',
          ambiguousRoleResolution: 'AuthenticatedRole',
        },
      ],
    },
    {
      dependsOn: [userPool, identityPool, userPoolClient],
    },
  );

  new aws.cognito.IdentityPoolProviderPrincipalTag(
    'identity-pool-provider-principal-tag-resource',
    {
      identityPoolId: identityPool.id,
      identityProviderName: $interpolate`cognito-idp.${settings.aws.region}.amazonaws.com/${userPool.id}`,
      useDefaults: true,
    },
  );

  // WAF
  new aws.wafv2.WebAclAssociation('cognito-user-pool-waf-association', {
    resourceArn: userPool.arn,
    webAclArn: webAcl.arn,
  });

  // Allow lambda email domain
  if (settings.cognito.emailPasswordLessLogin && preAuthenticationLambda) {
    new aws.lambda.Permission('allow-cognito-email-domain', {
      action: 'lambda:InvokeFunction',
      function: preAuthenticationLambda.name,
      principal: 'cognito-idp.amazonaws.com',
      sourceArn: userPool.arn,
    });
  }

  // Create Default User
  const adminUser = new aws.cognito.User('admin-user', {
    userPoolId: userPool.id,
    username: settings.cognito.email,
    attributes: {
      email: settings.cognito.email,
      email_verified: 'true',
    },
  });
  new aws.cognito.UserInGroup('assign-administrator-to-group', {
    userPoolId: userPool.id,
    groupName: adminGroup.name,
    username: adminUser.username,
  });

  return {
    roles: { adminRole, userRole },
    groups: { adminGroup, userGroup },
    identityPool,
    userPool,
    userPoolClient,
  };
}

export const cognito = Cognito();
