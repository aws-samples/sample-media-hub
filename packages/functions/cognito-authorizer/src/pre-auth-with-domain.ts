// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type {
  PreAuthenticationTriggerEvent,
  PreSignUpTriggerEvent,
} from 'aws-lambda';

export async function handler(
  event: PreAuthenticationTriggerEvent | PreSignUpTriggerEvent,
) {
  const { email } = event.request.userAttributes;
  let emailDomains: string[] = [];
  let isValid = false;

  if (process.env.EMAIL_DOMAINS) {
    emailDomains = JSON.parse(process.env.EMAIL_DOMAINS) as string[];
  }

  if (email && emailDomains.length) {
    for (const domain of emailDomains) {
      if (email.endsWith(`@${domain}`)) isValid = true;
    }
  }

  if (isValid) return event;
  throw new Error('Cannot authenticate users outside organization');
}
