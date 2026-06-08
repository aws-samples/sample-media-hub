// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { z } from 'zod';
import { TimelineSchema } from '../../schemas';
import { invokePegasus } from '../helper/pegasus-helper';

export type Timeline = z.infer<typeof TimelineSchema>;

/**
 * Pegasusを使って動画のタイムラインを生成
 */
export async function generateTimeline(s3Uri: string): Promise<Timeline> {
  console.log(`⏱️ Generating timeline for video: ${s3Uri}`);

  const prompt = `この動画の最初から最後まで全体を分析して、意味のあるチャプターに分割してください：

重要：動画の最初から最後まで、全ての内容を網羅してください。動画は最大1時間ある場合があります。

- 動画全体を自然なシーン変化やトピックの切り替わりで分割
- 各チャプターの開始・終了時刻（秒単位）を正確に記録
- 最後のチャプターは動画の終了時刻まで含める
- チャプターのタイトルと要約
- 各チャプターのタイトルと要約には、関連する動画のその部分の内容を反映してください。動画の内容に関係ないことは出力しないでください。これは絶対です
- 各チャプターのキーワード（オプション）
- 注意：1つのチャプターが10分（600秒）を超える場合は、内容に応じてさらに細かく分割することを検討してください

**重要：レスポンスは必ず以下のJSON形式で返してください：**
{
  "chapters": [
    {
      "startSec": 0,
      "endSec": 100,
      "title": "タイトル",
      "summary": "要約",
      "keywords": ["キーワード1", "キーワード2"]
    }
  ]
}

日本語で提供してください。`;

  const jsonSchema = {
    name: 'video_timeline',
    schema: {
      type: 'object',
      properties: {
        chapters: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              startSec: { type: 'number', description: '開始時刻（秒）' },
              endSec: { type: 'number', description: '終了時刻（秒）' },
              title: { type: 'string', description: 'チャプターのタイトル' },
              summary: { type: 'string', description: 'チャプターの要約' },
              keywords: {
                type: 'array',
                items: { type: 'string' },
                description: '関連キーワード',
              },
            },
            required: ['startSec', 'endSec', 'title', 'summary'],
          },
        },
      },
      required: ['chapters'],
    },
  };

  console.log('🧠 Generating timeline with Pegasus 1.2...');
  const result = await invokePegasus(
    s3Uri,
    prompt,
    jsonSchema,
    z.object({ chapters: TimelineSchema }),
    { temperature: 0 }, // Use temperature 0 for most deterministic output
  );
  const timeline = result.chapters;

  console.log('✅ Timeline generation completed!');
  console.log(`📊 Generated ${timeline.length} chapters`);

  return timeline;
}
