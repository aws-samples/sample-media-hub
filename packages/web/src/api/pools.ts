// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type {
  CreatePoolRequestSchema,
  CreatePoolResponseSchema,
  ListPoolsResponseSchema,
  PoolItemSchema,
  UpdatePoolRequestSchema,
  UpdatePoolResponseSchema,
} from '@media-hub/core/api/schemas';
import type { z } from 'zod';
import { signV4Request } from './signer';

const API_BASE_URL = import.meta.env.VITE_APP_API_URL;

export type Pool = z.infer<typeof PoolItemSchema>;
export type CreatePoolRequest = z.infer<typeof CreatePoolRequestSchema>;
export type CreatePoolResponse = z.infer<typeof CreatePoolResponseSchema>;
export type UpdatePoolRequest = z.infer<typeof UpdatePoolRequestSchema>;
export type UpdatePoolResponse = z.infer<typeof UpdatePoolResponseSchema>;
export type ListPoolsResponse = z.infer<typeof ListPoolsResponseSchema>;

/**
 * Get all pools for the authenticated user
 */
export async function getPools(): Promise<ListPoolsResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    '/api/v1/pools',
    'GET',
    'lambda',
    undefined,
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status === 200) {
    const responseData = await fetchReq.json();
    return responseData as ListPoolsResponse;
  }

  throw new Error('Failed to get pools');
}

/**
 * Create a new pool
 */
export async function createPool(
  request: CreatePoolRequest,
): Promise<CreatePoolResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    '/api/v1/pools',
    'POST',
    'lambda',
    request,
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status === 201) {
    const responseData = await fetchReq.json();
    return responseData;
  }

  throw new Error('Failed to create pool');
}

/**
 * Update an existing pool
 */
export async function updatePool(
  poolId: string,
  updates: UpdatePoolRequest,
): Promise<UpdatePoolResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/pools/${poolId}`,
    'PUT',
    'lambda',
    updates,
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status === 200) {
    const responseData = await fetchReq.json();
    return responseData;
  }

  throw new Error('Failed to update pool');
}

/**
 * Get a specific pool by ID
 */
export async function getPool(poolId: string): Promise<{ pool: Pool }> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/pools/${poolId}`,
    'GET',
    'lambda',
    undefined,
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status === 200) {
    const responseData = await fetchReq.json();
    return responseData;
  }

  throw new Error('Failed to get pool');
}

/**
 * Delete a pool
 */
export async function deletePool(poolId: string): Promise<{ message: string }> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/pools/${poolId}`,
    'DELETE',
    'lambda',
    undefined,
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status === 200) {
    const responseData = await fetchReq.json();
    return responseData;
  }

  throw new Error('Failed to delete pool');
}
