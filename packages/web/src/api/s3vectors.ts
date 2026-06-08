// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { signV4Request } from './signer';

const API_BASE_URL = import.meta.env.VITE_APP_API_URL;

export async function createVectorIndex(poolId: string): Promise<void> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/s3vectors/index/${poolId}`,
    'POST',
    'lambda',
    undefined,
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status === 204) {
    return;
  }

  throw new Error('Failed to create vector index');
}
