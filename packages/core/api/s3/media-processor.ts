// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { S3MediaInfo } from '../../types';

export function parseS3MediaEvent(
  bucket: string,
  objectKey: string,
): S3MediaInfo | null {
  console.log(`Processing: ${bucket}/${objectKey}`);

  // Extract data from S3 key
  // Format: media/poolId/videos|images|audios/mediaId.ext
  const pathParts = objectKey.split('/');
  if (pathParts.length !== 5 || pathParts[0] !== 'media') {
    console.log(`Invalid S3 key format: ${objectKey}`);
    return null;
  }

  const [_mediaPrefix, ownerId, poolId, mediaFolder, mediaIdWithExt] =
    pathParts;
  if (!ownerId || !poolId || !mediaFolder || !mediaIdWithExt) {
    console.log(
      `Missing path components: ownerId='${ownerId}', poolId='${poolId}', folder='${mediaFolder}', mediaId.ext='${mediaIdWithExt}'`,
    );
    return null;
  }

  const mediaId = mediaIdWithExt.split('.').slice(0, -1).join('.');
  const extension = mediaIdWithExt.split('.').pop()?.toLowerCase() || '';
  if (!mediaId || !extension) {
    console.log(`Invalid file name: ${mediaIdWithExt}`);
    return null;
  }

  console.log(
    `OwnerId: ${ownerId}, Pool: ${poolId}, Folder: ${mediaFolder}, MediaId: ${mediaId}, MediaIdWithExt: ${mediaIdWithExt}`,
  );

  return {
    bucket,
    objectKey,
    poolId,
    ownerId,
    mediaFolder,
    mediaId,
    fileName: '',
    extension,
    mediaType: getMimeType(mediaFolder, extension),
  };
}

// Convert to MIME type with special cases
const getMimeType = (mediaFolder: string, extension: string): string => {
  const baseType = mediaFolder.slice(0, -1); // videos -> video, images -> image, audios -> audio
  const ext = extension.toLowerCase();

  // Handle special cases
  const specialCases: Record<string, string> = {
    mp3: 'audio/mpeg',
    jpg: 'image/jpeg',
  };

  return specialCases[ext] || `${baseType}/${ext}`;
};
