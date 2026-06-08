// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { Scalar } from '@scalar/hono-api-reference';
import { Hono } from 'hono';
import type { LambdaContext, LambdaEvent } from 'hono/aws-lambda';
import { HTTPException } from 'hono/http-exception';
import { logger } from 'hono/logger';
import { openAPISpecs } from 'hono-openapi';
import { Resource } from 'sst/resource';

import 'zod-openapi/extend';
import {
  ConfigurationError,
  DuplicateError,
  EventProcessingError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '@media-hub/core/api/errors';
import { Events } from './events';
import { Media } from './media';
import { Pools } from './pools';
import { S3Api } from './s3';
import { S3VectorsApi } from './s3vectors';
import { Search } from './search';

export type Bindings = {
  event: LambdaEvent;
  lambdaContext: LambdaContext;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use(logger(), async (_c, next) => {
  return next();
});

const DevRoleAuth = {
  DevRoleAuth: {
    name: 'Test-Role-Name',
    type: 'apiKey',
    in: 'header',
    value: `${Resource.App.name}-dev-admin-role`, // role to use in scalar
  },
};

const securitySchemes = Resource.App.stage === 'dev' ? DevRoleAuth : {};

const api = () =>
  app
    // s3 upload signer
    .route('api/v1/s3', S3Api.route)
    // s3 vectors
    .route('api/v1/s3vectors', S3VectorsApi.route)
    // pools management
    .route('api/v1/pools', Pools.route)
    // media management
    .route('api/v1/pools', Media.route)
    // search
    .route('api/v1/search', Search.route)
    .get(
      '/openapi',
      openAPISpecs(app, {
        documentation: {
          info: {
            title: 'MediaHub Hono OpenAPI',
            version: '1.0.0',
            description:
              'Request might need special header setup in Auth section to work',
          },
          components: {
            securitySchemes,
          },
        },
      }),
    )
    .get(
      '/scalar',
      Scalar({
        theme: 'saturn',
        url: '/openapi',
      }),
    )
    // s3 upload event handling
    .route('/', Events.route);

app.route('/', api()).onError((error, c) => {
  // EventProcessingError - rethrow to trigger SQS retry
  if (error instanceof EventProcessingError) {
    console.error('EventProcessingError:', error.message);
    throw error;
  }

  // Zod validation errors
  if (error.name === 'ZodError') {
    console.error('ZodError:', error.message);
    return c.json({ code: 'validation_error', message: 'Bad request' }, 400);
  }
  // Custom domain errors
  if (error instanceof ValidationError) {
    return c.json({ code: 'validation_error', message: error.message }, 400);
  }
  if (error instanceof UnauthorizedError) {
    return c.json({ code: 'unauthorized', message: error.message }, 401);
  }
  if (error instanceof ForbiddenError) {
    return c.json({ code: 'forbidden', message: error.message }, 403);
  }
  if (error instanceof NotFoundError) {
    return c.json({ code: 'not_found', message: error.message }, 404);
  }
  if (error instanceof DuplicateError) {
    return c.json({ code: 'duplicate', message: error.message }, 409);
  }
  if (error instanceof ConfigurationError) {
    return c.json({ code: 'configuration_error', message: error.message }, 503);
  }

  // HTTP exceptions
  if (error instanceof HTTPException) {
    return error.getResponse();
  }

  // Unhandled errors
  if (error instanceof Error) {
    console.error(error);
    return c.json(
      {
        code: 'internal',
        message: 'Internal server error',
        cause: error.message,
      },
      500,
    );
  }

  console.error(error);
  return c.json({ code: 'internal', message: 'Internal server error' }, 500);
});

export default app;
