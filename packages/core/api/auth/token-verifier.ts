// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { CognitoJwtVerifier } from 'aws-jwt-verify';

export type CognitoIdTokenPayload = {
  sub?: string;
  email?: string;
  'cognito:groups'?: string[];
} & Record<string, unknown>;

export async function decodeIdToken(
  token?: string,
  userPoolId?: string,
): Promise<CognitoIdTokenPayload | null> {
  if (!token) return null;
  if (!userPoolId) userPoolId = process.env.COGNITO_USER_POOL_ID;
  if (!userPoolId) return null;

  const verifier = CognitoJwtVerifier.create({
    userPoolId,
    tokenUse: 'id',
  });

  try {
    await verifier.verify(token, { tokenUse: 'id', clientId: null });
    return decode(token);
  } catch {
    console.log('Token id is not valid!');
    return null;
  }
}

function decode(token?: string): CognitoIdTokenPayload | null {
  if (!token) return null;
  try {
    const payload = token.split('.');
    if (!payload[1]) return null;
    const data = Buffer.from(payload[1], 'base64url').toString('utf8');
    return JSON.parse(data) as CognitoIdTokenPayload;
  } catch (err) {
    if (err instanceof Error)
      console.error('Error decoding JWT payload:', err.message);
    return null;
  }
}
