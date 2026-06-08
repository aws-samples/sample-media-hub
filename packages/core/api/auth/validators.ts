// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { Context } from 'hono';
import { Resource } from 'sst/resource';
import { ForbiddenError } from '../errors';
import { getOwnerIdFromRequest } from './extractors';
import { decodeIdToken } from './token-verifier';

/**
 * Check if user has admin access
 */
export async function validateAdminAccess(c: Context): Promise<boolean> {
  try {
    const token = c.req.header('Cognito-Id-Token');

    if (!token) {
      return false;
    }

    const decoded = await decodeIdToken(token);
    if (!decoded) return false;

    // Check if user belongs to administrator group
    const groups = decoded['cognito:groups'] ?? [];
    return groups.includes('administrator-group');
  } catch {
    return false;
  }
}

/**
 * Require owner access (user owns resource or is admin)
 */
export async function requireOwnerAccess(
  c: Context,
  resourceOwnerId: string,
): Promise<void> {
  // Skip validation in test environment
  if (process.env.DEV_ENV_TEST === 'true' && Resource.App.stage === 'dev') {
    return;
  }

  const isAdmin = await validateAdminAccess(c);
  if (isAdmin) return;

  const ownerId = await getOwnerIdFromRequest(c);
  if (ownerId !== resourceOwnerId) {
    throw new ForbiddenError('Forbidden');
  }
}
