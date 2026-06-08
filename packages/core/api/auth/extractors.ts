// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { Context } from 'hono';
import { UnauthorizedError } from '../errors';
import { decodeIdToken } from './token-verifier';

/**
 * Extract owner ID from Cognito-Id-Token header
 */
export async function getOwnerIdFromRequest(c: Context): Promise<string> {
  const token = c.req.header('Cognito-Id-Token');

  if (!token) {
    throw new UnauthorizedError('Cognito-Id-Token header required');
  }

  const decoded = await decodeIdToken(token);

  if (!decoded?.sub) {
    throw new UnauthorizedError('Invalid token');
  }

  return decoded.sub;
}
