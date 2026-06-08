// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

export function CreateUserRole(
  assumeRolePolicy: $util.Output<aws.iam.GetPolicyDocumentResult>,
  userPoolArn: $util.Input<string>,
) {
  const userRole = new aws.iam.Role(`${$app.name}-${$app.stage}-user-role`, {
    assumeRolePolicy: assumeRolePolicy.json,
  });

  new aws.iam.RolePolicy(
    `${$app.name}-${$app.stage}-user-role-policy`,
    {
      role: userRole.id,
      policy: aws.iam.getPolicyDocumentOutput({
        statements: [
          {
            effect: 'Allow',
            actions: ['cognito-idp:GetUser', 'cognito-idp:GetGroup'],
            resources: [userPoolArn],
          },
        ],
      }).json,
    },
    {
      dependsOn: [userRole],
    },
  );

  return userRole;
}
