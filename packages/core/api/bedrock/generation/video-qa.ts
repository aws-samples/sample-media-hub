// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { z } from 'zod';
import type {
  ConversationHistorySchema,
  VideoMetadataSchema,
} from '../../schemas';
import { AskVideoResponseSchema } from '../../schemas';
import { invokePegasus } from '../helper/pegasus-helper';

type VideoMetadata = z.infer<typeof VideoMetadataSchema>;
type AskVideoResult = z.infer<typeof AskVideoResponseSchema>;
type ConversationHistory = z.infer<typeof ConversationHistorySchema>;

export async function askVideoQuestion(
  s3Uri: string,
  question: string,
  metadata?: VideoMetadata,
  conversationHistory?: ConversationHistory,
): Promise<AskVideoResult> {
  console.log(`💬 Answering question: ${question}`);

  // Try with full history first
  try {
    return await invokeWithHistory(
      s3Uri,
      question,
      metadata,
      conversationHistory,
    );
  } catch (error) {
    // Check if it's a token limit error
    const message = error instanceof Error ? error.message : '';
    const isTokenLimit =
      message.includes('Input token count') ||
      message.includes('should be at most 2000');

    if (isTokenLimit && conversationHistory && conversationHistory.length > 3) {
      console.warn(
        '⚠️ Token limit exceeded, retrying with last 3 conversations only...',
      );

      // Retry with last 3 conversations only
      const reducedHistory = conversationHistory.slice(-3);
      return await invokeWithHistory(s3Uri, question, metadata, reducedHistory);
    }

    throw error;
  }
}

async function invokeWithHistory(
  s3Uri: string,
  question: string,
  metadata?: VideoMetadata,
  conversationHistory?: ConversationHistory,
): Promise<AskVideoResult> {
  const context = metadata ? buildContext(metadata) : '';
  const history =
    conversationHistory && conversationHistory.length > 0
      ? buildHistory(conversationHistory)
      : '';

  const prompt = `この動画について、以下の質問に正確に答えてください。

${context ? `Context: ${context}\n` : ''}${history ? `Previous conversation:\n${history}\n` : ''}質問: ${question}

注意:
- 動画の内容を直接確認して回答してください
- 過去の会話がある場合は、過去の会話を元にユーザーの質問の意図を考えてそれに沿うように回答してください
- 質問に正確に関連する箇所のみを特定してください。
- 関連する質問を最低1つ以上提案してください
- 必ず日本語で回答してください
- もし回答できるような内容が動画にない場合は全ての項目の値を初期値などの無意味な値にしてoutputSchemaに合うように返してください`;

  const jsonSchema = {
    name: 'video_qa_response',
    schema: {
      type: 'object',
      properties: {
        answer: {
          type: 'string',
          description: '質問への回答（日本語で簡潔に）',
        },
        relevantScenes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              startSec: { type: 'number', description: '開始秒数' },
              endSec: { type: 'number', description: '終了秒数' },
              description: { type: 'string', description: '該当箇所の説明' },
            },
            required: ['startSec', 'endSec'],
          },
          description: '質問に関連する動画の箇所',
        },
        followUpQuestions: {
          type: 'array',
          items: { type: 'string' },
          description: '関連する質問（最低1つ以上）',
        },
      },
      required: ['answer', 'relevantScenes', 'followUpQuestions'],
    },
  };

  const result = await invokePegasus(
    s3Uri,
    prompt,
    jsonSchema,
    AskVideoResponseSchema,
  );

  console.log(
    `✅ Answer generated with ${result.relevantScenes.length} relevant scenes`,
  );

  return result;
}

function buildContext(metadata: VideoMetadata): string {
  // Only include summary to not exceed the max input token 2000
  return `動画の概要: ${metadata.overview.summary.substring(0, 300)}`;
}

function buildHistory(history: ConversationHistory): string {
  // Include all history, truncate each answer to save tokens
  return history
    .map((msg) => `Q: ${msg.question}\nA: ${msg.answer.substring(0, 150)}`)
    .join('\n\n');
}
