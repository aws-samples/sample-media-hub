// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { z } from 'zod';
import { VideoOverviewSchema } from '../../schemas';
import { invokePegasus } from '../helper/pegasus-helper';

export type VideoOverview = z.infer<typeof VideoOverviewSchema>;

/**
 * Pegasusを使って動画の概要を生成
 */
export async function generateOverview(s3Uri: string): Promise<VideoOverview> {
  console.log(`📝 Generating overview for video: ${s3Uri}`);

  const prompt = `この動画を分析して、以下の情報を日本語で提供してください：

1. 動画全体の要約（200文字程度）
2. 主要なキーワードやタグ（5-10個）
3. 動画の言語
4. 視聴者がこの動画に対して質問しそうな内容の例（3-5個）`;

  const jsonSchema = {
    name: 'video_overview',
    schema: {
      type: 'object',
      properties: {
        summary: { type: 'string', description: '動画全体の要約' },
        keywords: {
          type: 'array',
          items: { type: 'string' },
          description: '主要なキーワードやタグ',
        },
        language: { type: 'string', description: '動画の言語' },
        suggestedQuestions: {
          type: 'array',
          items: { type: 'string' },
          description: '視聴者が質問しそうな内容',
        },
      },
      required: ['summary', 'keywords', 'language', 'suggestedQuestions'],
    },
  };

  console.log('🧠 Generating overview with Pegasus 1.2...');
  const overview = await invokePegasus(
    s3Uri,
    prompt,
    jsonSchema,
    VideoOverviewSchema,
  );

  console.log('✅ Overview generation completed!');
  console.log(`📊 Generated overview: ${overview.summary.substring(0, 50)}...`);

  return overview;
}
