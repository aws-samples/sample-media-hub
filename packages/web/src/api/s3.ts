// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type {
  MediaDownloadUrlResponse,
  MediaUploadUrlInput,
  MediaUploadUrlResponse,
} from '@media-hub/core/api/schemas';
import type { z } from 'zod';
import { signV4Request } from './signer';

const API_BASE_URL = import.meta.env.VITE_APP_API_URL;

export type UploadUrlRequest = z.infer<typeof MediaUploadUrlInput>;
export type UploadUrlResponse = z.infer<typeof MediaUploadUrlResponse>;
export type DownloadUrlResponse = z.infer<typeof MediaDownloadUrlResponse>;

export async function getUploadUrl(
  request: UploadUrlRequest,
): Promise<UploadUrlResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    '/api/v1/s3/media/upload-url',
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

  throw new Error('Failed to get upload URL');
}

export async function getDownloadUrl(
  poolId: string,
  mediaId: string,
): Promise<DownloadUrlResponse> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/s3/media/${poolId}/${mediaId}/download-url`,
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

  throw new Error('Failed to get download URL');
}

export async function uploadToS3(signedUrl: string, file: File): Promise<void> {
  try {
    const fetchReq = await fetch(signedUrl, {
      method: 'PUT',
      body: file,
      headers: {
        'Content-Type': file.type,
      },
    });

    if (fetchReq.ok) return;

    throw new Error('Failed to upload file to S3');
  } catch (e) {
    throw e instanceof Error ? e : new Error('Failed to upload file to S3');
  }
}

export async function notifyUploadCompleted(
  poolId: string,
  mediaId: string,
): Promise<void> {
  const fetchReq = await signV4Request(
    API_BASE_URL,
    `/api/v1/s3/media/${poolId}/${mediaId}/upload-completed`,
    'PUT',
    'lambda',
    undefined,
    'application/json',
  );

  if (fetchReq instanceof Error) {
    throw fetchReq;
  }

  if (fetchReq?.status === 200) return;

  throw new Error('Failed to notify upload completion');
}
