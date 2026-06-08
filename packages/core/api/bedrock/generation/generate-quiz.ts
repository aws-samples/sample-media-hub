// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { z } from 'zod';
import { VideoQuizSchema } from '../../schemas';
import { invokePegasus } from '../helper/pegasus-helper';

export type VideoQuiz = z.infer<typeof VideoQuizSchema>;

/**
 * Pegasusを使って動画の確認問題を生成
 */
export async function generateQuiz(s3Uri: string): Promise<VideoQuiz> {
  console.log(`📝 Generating quiz for video: ${s3Uri}`);

  const prompt = `この動画の内容を理解したかを確認するための問題を作成してください：

- 動画の重要なポイントを理解しているかを確認する問題を5問作成
- 各問題は4択形式
- 重要：正解の位置は必ずバラバラにすること
  - 5問の正解インデックスは 0, 1, 2, 3 をバランスよく使用
  - 同じインデックスが連続しないように
  - 例：問1は2番目、問2は0番目、問3は3番目、問4は1番目、問5は2番目
- 各問題に解説を付ける
- 可能であれば、関連する動画の開始時刻（秒）も含める

日本語で提供してください。`;

  const jsonSchema = {
    name: 'video_quiz',
    schema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string', description: '問題文' },
              options: {
                type: 'array',
                items: { type: 'string' },
                description: '選択肢（4つ）',
              },
              correctAnswer: {
                type: 'number',
                description:
                  '正解のインデックス（0から始まる）。5問全体で0,1,2,3をバランスよく分散させること',
              },
              explanation: { type: 'string', description: '解説' },
              relatedTimeSec: {
                type: 'number',
                description: '関連する動画の開始時刻（秒）',
              },
            },
            required: ['question', 'options', 'correctAnswer', 'explanation'],
          },
        },
      },
      required: ['questions'],
    },
  };

  console.log('🧠 Generating quiz with Pegasus 1.2...');
  const quiz = await invokePegasus(s3Uri, prompt, jsonSchema, VideoQuizSchema);

  console.log('✅ Quiz generation completed!');
  console.log(`📊 Generated ${quiz.questions.length} questions`);

  return quiz;
}
