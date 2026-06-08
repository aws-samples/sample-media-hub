// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { VideoSearchResponse } from '@/api/search';

type SearchResult = VideoSearchResponse['results'][0];

export interface MergedScene {
  mediaId: string;
  ownerId: string;
  poolId: string;
  fileName: string;
  mediaType: string;
  startTime: string;
  endTime: string;
  startSec: number;
  endSec: number;
  distance: number;
  rank: number;
  embeddingMetadata: Record<string, unknown>;
  uploadedAt: string;
  frameCount: number;
  frames: SearchResult[];
}

export interface GroupedVideo {
  mediaId: string;
  fileName: string;
  scenes: MergedScene[];
  totalScenes: number;
  bestMatchStartSec: number;
  bestMatchDistance: number;
}

/**
 * 連続シーン（15秒以内）を統合
 */
export function mergeConsecutiveScenes(results: SearchResult[]): MergedScene[] {
  if (results.length === 0) return [];

  const sorted = [...results].sort((a, b) => {
    if (a.mediaId !== b.mediaId) return a.mediaId.localeCompare(b.mediaId);
    return a.startSec - b.startSec;
  });

  const merged: MergedScene[] = [];
  let currentGroup: SearchResult[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];

    if (curr.mediaId === prev.mediaId && curr.startSec - prev.endSec <= 15) {
      currentGroup.push(curr);
    } else {
      merged.push(createMergedScene(currentGroup));
      currentGroup = [curr];
    }
  }

  if (currentGroup.length > 0) {
    merged.push(createMergedScene(currentGroup));
  }

  return merged;
}

function createMergedScene(frames: SearchResult[]): MergedScene {
  const first = frames[0];
  const last = frames[frames.length - 1];

  return {
    mediaId: first.mediaId,
    ownerId: first.ownerId,
    poolId: first.poolId,
    fileName: first.fileName,
    mediaType: first.mediaType,
    startTime: first.startTime,
    endTime: last.endTime,
    startSec: first.startSec,
    endSec: last.endSec,
    distance: frames.reduce((sum, f) => sum + f.distance, 0) / frames.length,
    rank: first.rank,
    embeddingMetadata: first.embeddingMetadata,
    uploadedAt: first.uploadedAt,
    frameCount: frames.length,
    frames,
  };
}

/**
 * 動画ごとにグループ化
 */
export function groupByVideo(scenes: MergedScene[]): GroupedVideo[] {
  const grouped = new Map<string, MergedScene[]>();

  for (const scene of scenes) {
    if (!grouped.has(scene.mediaId)) {
      grouped.set(scene.mediaId, []);
    }
    grouped.get(scene.mediaId)?.push(scene);
  }

  return Array.from(grouped.entries())
    .map(([mediaId, scenes]) => {
      // Sort scenes by time
      const sortedScenes = [...scenes].sort((a, b) => a.startSec - b.startSec);

      // Scene with highest match (smaller distance = higher similarity)
      const bestMatchScene = scenes.reduce((best, current) =>
        current.distance < best.distance ? current : best,
      );

      return {
        mediaId,
        fileName: scenes[0].fileName,
        scenes: sortedScenes,
        totalScenes: scenes.length,
        bestMatchStartSec: bestMatchScene.startSec,
        bestMatchDistance: bestMatchScene.distance,
      };
    })
    .sort((a, b) => a.bestMatchDistance - b.bestMatchDistance);
}
