// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type {
  SearchImageUploadUrlRequestSchema,
  SearchImageUploadUrlResponseSchema,
  VideoSearchRequestSchema,
  VideoSearchResponseSchema,
} from '@media-hub/core/api/schemas';
import type { z } from 'zod';
import { signV4Request } from './signer';

const API_BASE_URL = import.meta.env.VITE_APP_API_URL;

export type VideoSearchRequest = z.infer<typeof VideoSearchRequestSchema>;
export type VideoSearchResponse = z.infer<typeof VideoSearchResponseSchema>;
export type SearchImageUploadUrlRequest = z.infer<
  typeof SearchImageUploadUrlRequestSchema
>;
export type SearchImageUploadUrlResponse = z.infer<
  typeof SearchImageUploadUrlResponseSchema
>;

export async function searchVideos(
  request: VideoSearchRequest,
): Promise<VideoSearchResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    '/api/v1/search/videos',
    'POST',
    'lambda',
    request,
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status === 200) {
    const responseData = await fetchReq.json();
    return responseData;
  }

  throw new Error('Failed to search videos');
}

export async function getSearchImageUploadUrl(
  request: SearchImageUploadUrlRequest,
): Promise<SearchImageUploadUrlResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    '/api/v1/search/image-upload-url',
    'POST',
    'lambda',
    request,
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status === 200) {
    const responseData = await fetchReq.json();
    return responseData;
  }

  throw new Error('Failed to get search image upload URL');
}
