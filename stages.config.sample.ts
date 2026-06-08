// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { infraConfig } from './infra/types';

const profile = process.env.AWS_PROFILE || '';
const email = process.env.EMAIL || '';
const region = process.env.AWS_REGION || 'us-east-1';
const cors = process.env.CORS_ORIGINS?.split(',') || ['*'];
const allowedIps = process.env.ALLOWED_IPS?.split(',').filter(Boolean) || [];

const dev: infraConfig = {
  appName: 'media-hub',
  appVersion: '0.0.1',
  bedrock: {
    models: {
      pegasus: 'us.twelvelabs.pegasus-1-2-v1:0',
    },
  },
  waf: {
    allowedIps,
    allowedCountryCodes: ['JP'],
  },
  cors: ['http://localhost:5173'],
  aws: {
    profile,
    region,
  },
  cognito: {
    email,
    adminUserName: 'admin', // By default, added to administrators group
  },
};

const stag: infraConfig = {
  appName: 'media-hub',
  appVersion: '0.0.1',
  bedrock: {
    models: {
      pegasus: 'us.twelvelabs.pegasus-1-2-v1:0',
    },
  },
  waf: {
    allowedIps,
    allowedCountryCodes: ['JP'],
  },
  cors,
  aws: {
    profile,
    region,
  },
  cognito: {
    email,
    adminUserName: 'admin', // By default, added to administrators group
  },
};

const prod: infraConfig = {
  appName: 'media-hub',
  appVersion: '0.0.1',
  bedrock: {
    models: {
      pegasus: 'us.twelvelabs.pegasus-1-2-v1:0',
    },
  },
  waf: {
    allowedIps,
    allowedCountryCodes: ['JP'],
  },
  cors,
  aws: {
    profile,
    region,
  },
  cognito: {
    email,
    adminUserName: 'admin', // By default, added to administrators group
  },
};

export const stages = { prod, dev, stag };
