// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { z } from 'zod';
import type { VideoMetadataSchema } from '../../schemas';
import { generateOverview } from './generate-overview';
import { generateQuiz } from './generate-quiz';
import { generateTimeline } from './generate-timeline';

export type VideoMetadata = z.infer<typeof VideoMetadataSchema>;

/**
 * Pegasusを使って動画のメタデータ（overview, timeline, quiz）を生成
 */
export async function generateMetadata(s3Uri: string): Promise<VideoMetadata> {
  console.log(`🎬 Generating metadata for video: ${s3Uri}`);

  // Generate overview
  console.log('📝 Step 1/3: Generating overview...');
  const overview = await generateOverview(s3Uri);

  // Wait 5 seconds before next generation
  await new Promise((resolve) => setTimeout(resolve, 5000));

  // Generate timeline
  console.log('⏱️ Step 2/3: Generating timeline...');
  const timeline = await generateTimeline(s3Uri);

  // Wait 5 seconds before next generation
  await new Promise((resolve) => setTimeout(resolve, 5000));

  // Generate quiz
  console.log('📝 Step 3/3: Generating quiz...');
  const quiz = await generateQuiz(s3Uri);

  const metadata: VideoMetadata = {
    overview,
    timeline,
    quiz,
  };

  console.log('✅ All metadata generation completed!');
  console.log(`📊 Generated metadata:`);
  console.log(`  - Overview: ${metadata.overview.summary.substring(0, 50)}...`);
  console.log(`  - Chapters: ${metadata.timeline?.length || 0}`);
  console.log(`  - Quiz Questions: ${metadata.quiz?.questions.length || 0}`);

  return metadata;
}
