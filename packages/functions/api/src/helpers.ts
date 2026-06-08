// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import type { ResolverResult } from 'hono-openapi';
import { resolver } from 'hono-openapi/zod';
import type { ZodSchema } from 'zod';

const errorSchema = {
  type: 'object',
  properties: {
    code: { type: 'string' },
    message: { type: 'string' },
  },
  required: ['code', 'message'],
} as const;

type ApiResponse = {
  description: string;
  content: { 'application/json': { schema: object | ResolverResult } };
};

export function generateApiResponses(
  description: string,
  schema?: ZodSchema | null,
) {
  const responses: Record<string, ApiResponse> = {
    400: {
      description: 'Bad Request',
      content: { 'application/json': { schema: errorSchema } },
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: errorSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: errorSchema } },
    },
    404: {
      description: 'Not Found',
      content: { 'application/json': { schema: errorSchema } },
    },
    409: {
      description: 'Conflict',
      content: { 'application/json': { schema: errorSchema } },
    },
    500: {
      description: 'Internal Server Error',
      content: { 'application/json': { schema: errorSchema } },
    },
    503: {
      description: 'Service Unavailable',
      content: { 'application/json': { schema: errorSchema } },
    },
  };

  if (schema) {
    responses[200] = {
      description,
      content: { 'application/json': { schema: resolver(schema) } },
    };
  }

  return responses;
}
