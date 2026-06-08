// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { restApi } from './lambda/lambda-rest-api';

export const restApiEndpoint = restApi.url;
