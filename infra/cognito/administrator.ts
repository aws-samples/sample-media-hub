// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

export function CreateAdministratorRole(
  assumeRolePolicy: $util.Output<aws.iam.GetPolicyDocumentResult>,
  userPoolArn: $util.Input<string>,
) {
  const adminRole = new aws.iam.Role(`${$app.name}-${$app.stage}-admin-role`, {
    assumeRolePolicy: assumeRolePolicy.json,
  });

  new aws.iam.RolePolicy(
    `${$app.name}-${$app.stage}-admin-role-policy`,
    {
      role: adminRole.id,
      policy: aws.iam.getPolicyDocumentOutput({
        statements: [
          {
            effect: 'Allow',
            actions: [
              'cognito-idp:ListUsers',
              'cognito-idp:ListUsersInGroup',
              'cognito-idp:ListGroups',
              'cognito-idp:GetUser',
              'cognito-idp:GetUserAttributeVerificationCode',
              'cognito-idp:GetGroup',
              'cognito-idp:AdminListGroupsForUser',
              'cognito-idp:AdminCreateUser',
              'cognito-idp:AdminAddUserToGroup',
              'cognito-idp:AdminDisableUser',
              'cognito-idp:AdminEnableUser',
              'cognito-idp:AdminDeleteUser',
            ],
            resources: [userPoolArn],
          },
        ],
      }).json,
    },
    {
      dependsOn: [adminRole],
    },
  );

  return adminRole;
}
