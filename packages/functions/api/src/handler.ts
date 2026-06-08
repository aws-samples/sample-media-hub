// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { handle } from 'hono/aws-lambda';
import app from './app';

export const handler = handle(app);
