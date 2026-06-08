// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { MediaEventSchema } from '@media-hub/core/api/schemas';
import { events } from 'aws-amplify/data';
import { useToast } from 'primevue/usetoast';
import { ref } from 'vue';
import type { z } from 'zod';

export type MediaEvent = z.infer<typeof MediaEventSchema>;

function parseEventSubject(
  subject: string,
): { poolId: string; mediaId: string } | null {
  // Extract poolId and mediaId from subject (format: pool/{poolId}/media/{mediaId})
  const match = subject.match(/pool\/([^/]+)\/media\/([^/]+)/);
  // subjectMatch = [
  //   "pool/abc123/media/xyz789",  // [0] Full match
  //   "abc123",                     // [1] poolId
  //   "xyz789"                      // [2] mediaId
  // ]
  if (!match) return null;
  return {
    poolId: match[1],
    mediaId: match[2],
  };
}

function getToastConfig(event: MediaEvent) {
  const parsed = parseEventSubject(event.subject);
  if (!parsed) return null;

  const { mediaId } = parsed;
  const { processingState } = event.data;

  // Upload waiting (SQS queue) - show during retries
  if (event.type === 'media.upload.waiting') {
    return {
      severity: 'info' as const,
      summary: 'Waiting for Processing',
      detail: `Media ${mediaId} is in queue`,
      life: 3000,
    };
  }

  // Upload progress events
  if (event.type === 'media.upload.progress' && processingState?.steps) {
    const lastCompletedStep = [...processingState.steps]
      .reverse()
      .find((s) => s.status === 'COMPLETED');

    if (lastCompletedStep) {
      const stepMessages: Record<string, { summary: string; detail: string }> =
        {
          s3_uploaded: {
            summary: 'Upload Complete',
            detail: `Media ${mediaId} uploaded, processing...`,
          },
          embeddings_stored: {
            summary: 'Embedding Complete',
            detail: `Media ${mediaId} embeddings generated`,
          },
        };
      const message = stepMessages[lastCompletedStep.name];
      if (message) {
        return {
          severity: 'info' as const,
          ...message,
          life: 3000,
        };
      }
    }
  }

  // Upload completed
  if (event.type === 'media.upload.completed') {
    return {
      severity: 'success' as const,
      summary: 'Processing Complete',
      detail: `Media ${mediaId} is ready`,
      life: 3000,
    };
  }

  // Deletion completed
  if (event.type === 'media.deletion.completed') {
    return {
      severity: 'success' as const,
      summary: 'Deletion Success',
      detail: `Media ${mediaId} is successfully deleted`,
      life: 3000,
    };
  }

  // Upload error - final failure after all retries
  if (event.type === 'media.upload.error' && processingState?.steps) {
    const failedStep = processingState.steps.find((s) => s.status === 'FAILED');
    if (failedStep) {
      return {
        severity: 'error' as const,
        summary: 'Processing Failed',
        detail: failedStep.error || `Media ${mediaId} processing failed`,
        life: 5000,
      };
    }
  }

  return null;
}

export function useMediaEvents() {
  const toast = useToast();
  const isConnected = ref(false);
  const activeChannels = ref<Set<string>>(new Set());

  async function subscribeToPool(
    poolId: string,
    onMediaUpdate: (event: MediaEvent) => void,
  ) {
    try {
      const appName = import.meta.env.VITE_APP_NAME || 'media-hub';
      const stageName = import.meta.env.VITE_APP_STAGE || 'dev';
      const channelName = `${appName}-${stageName}/${poolId}`;

      if (activeChannels.value.has(channelName)) {
        console.log(`Already subscribed to channel: ${channelName}`);
        return;
      }

      const channel = await events.connect(channelName, {
        authMode: 'iam',
      });

      console.log('Successfully connected to channel:', channelName);

      channel.subscribe({
        next: (data) => {
          try {
            console.log('AppSync event data:', data);
            const event = data.event as MediaEvent;

            // update MediaItem data
            onMediaUpdate(event);

            // Show toast notification for status changes
            const toastConfig = getToastConfig(event);
            if (toastConfig) {
              toast.add(toastConfig);
            }
          } catch (error) {
            console.error('Failed to parse media event:', error);
          }
        },
        error: (err) => {
          console.error('Media events subscription error:', err);
          toast.add({
            severity: 'warn',
            summary: 'Connection Error',
            detail: 'Lost connection to media updates',
            life: 3000,
          });
          activeChannels.value.delete(channelName);
        },
      });

      activeChannels.value.add(channelName);
      isConnected.value = true;
      console.log(`Subscribed to media events: ${channelName}`);
    } catch (error) {
      console.error('Failed to subscribe to media events:', error);
      toast.add({
        severity: 'error',
        summary: 'Subscription Error',
        detail: 'Failed to connect to media updates',
        life: 5000,
      });
    }
  }

  async function unsubscribeFromPool(poolId: string) {
    const appName = import.meta.env.VITE_APP_NAME || 'media-hub';
    const stageName = import.meta.env.VITE_APP_STAGE || 'dev';
    const channelName = `${appName}-${stageName}/${poolId}`;

    activeChannels.value.delete(channelName);

    if (activeChannels.value.size === 0) {
      await events.closeAll();
      isConnected.value = false;
      console.log('Disconnected from all media events');
    }
  }

  async function disconnectAll() {
    await events.closeAll();
    activeChannels.value.clear();
    isConnected.value = false;
    console.log('Disconnected from all media events');
  }

  return {
    isConnected,
    activeChannels,
    subscribeToPool,
    unsubscribeFromPool,
    disconnectAll,
  };
}
