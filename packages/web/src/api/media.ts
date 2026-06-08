// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type {
  AskVideoRequestSchema,
  AskVideoResponseSchema,
  GenerateMetadataResponseSchema,
  GetMediaResponseSchema,
  ListMediaResponseSchema,
  MediaItemSchema,
  UpdateMediaRequestSchema,
  UpdateMediaResponseSchema,
} from '@media-hub/core/api/schemas';
import type { z } from 'zod';
import { signV4Request } from './signer';

const API_BASE_URL = import.meta.env.VITE_APP_API_URL;

export type MediaItem = z.infer<typeof MediaItemSchema>;
export type MediaListResponse = z.infer<typeof ListMediaResponseSchema>;
export type MediaDetailsResponse = z.infer<typeof GetMediaResponseSchema>;
export type UpdateMediaRequest = z.infer<typeof UpdateMediaRequestSchema>;
export type UpdateMediaResponse = z.infer<typeof UpdateMediaResponseSchema>;
export type GenerateMetadataResponse = z.infer<
  typeof GenerateMetadataResponseSchema
>;
export type AskVideoRequest = z.infer<typeof AskVideoRequestSchema>;
export type AskVideoResponse = z.infer<typeof AskVideoResponseSchema>;

export async function getMediaList(poolId: string): Promise<MediaListResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/pools/${poolId}/media`,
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

  throw new Error('Failed to get media list');
}

export async function deleteMedia(
  poolId: string,
  mediaId: string,
): Promise<void> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/pools/${poolId}/media/${mediaId}`,
    'DELETE',
    'lambda',
    undefined,
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status !== 200) {
    throw new Error('Failed to delete media');
  }
}

export async function getMediaDetails(
  poolId: string,
  mediaId: string,
): Promise<MediaDetailsResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/pools/${poolId}/media/${mediaId}`,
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

  throw new Error('Failed to get media details');
}

export async function updateMedia(
  poolId: string,
  mediaId: string,
  updates: UpdateMediaRequest,
): Promise<UpdateMediaResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/pools/${poolId}/media/${mediaId}`,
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

  throw new Error('Failed to update media');
}

export async function generateMetadata(
  poolId: string,
  mediaId: string,
): Promise<GenerateMetadataResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/pools/${poolId}/media/${mediaId}/metadata`,
    'POST',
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

  throw new Error('Failed to generate metadata');
}

export async function askVideoQuestion(
  poolId: string,
  mediaId: string,
  question: string,
  conversationHistory?: Array<{ question: string; answer: string }>,
): Promise<AskVideoResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/pools/${poolId}/media/${mediaId}/ask`,
    'POST',
    'lambda',
    { question, conversationHistory },
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status === 200) {
    const responseData = await fetchReq.json();
    return responseData;
  }

  throw new Error('Failed to ask question');
}
