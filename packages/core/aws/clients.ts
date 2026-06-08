// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { S3VectorsClient } from '@aws-sdk/client-s3vectors';
import { GetCallerIdentityCommand, STSClient } from '@aws-sdk/client-sts';
import { fromIni } from '@aws-sdk/credential-providers';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

export function getAwsCredentials() {
  if (process.env.AWS_PROFILE) {
    const credentials = fromIni({
      profile: process.env.AWS_PROFILE,
      filepath: '~/.aws/credentials',
      configFilepath: '~/.aws/config',
    });
    return credentials;
  }
  return undefined;
}

export function ddb() {
  const credentials = getAwsCredentials();
  let client = new DynamoDBClient();
  if (credentials)
    client = new DynamoDBClient({
      credentials,
    });

  return {
    client: client,
    documentClient: DynamoDBDocumentClient.from(client),
  };
}

export function bedrockRuntimeClient() {
  const credentials = getAwsCredentials();
  let client = new BedrockRuntimeClient({ region: process.env.AWS_REGION });
  if (credentials)
    client = new BedrockRuntimeClient({
      credentials,
      region: process.env.AWS_REGION,
    });
  return client;
}

export function bedrockInferenceRegionPrefix() {
  if (process.env.AWS_REGION) {
    if (process.env.AWS_REGION.startsWith('us')) return 'us';
    if (process.env.AWS_REGION.startsWith('ap')) return 'apac';
  } else {
    return 'us';
  }
}

export function s3Client() {
  const credentials = getAwsCredentials();
  let client = new S3Client({ region: process.env.AWS_REGION });
  if (credentials)
    client = new S3Client({ credentials, region: process.env.AWS_REGION });
  return client;
}

export function s3VectorsClient() {
  const credentials = getAwsCredentials();
  let client = new S3VectorsClient({ region: process.env.AWS_REGION });
  if (credentials)
    client = new S3VectorsClient({
      credentials,
      region: process.env.AWS_REGION,
    });
  return client;
}

export function stsClient() {
  const credentials = getAwsCredentials();
  let client = new STSClient({ region: process.env.AWS_REGION });
  if (credentials)
    client = new STSClient({ credentials, region: process.env.AWS_REGION });
  return client;
}

async function fetchAccountIdFromSts(): Promise<string> {
  const sts = stsClient();
  const command = new GetCallerIdentityCommand({});
  const response = await sts.send(command);
  if (!response.Account) {
    throw new Error('STS GetCallerIdentity returned no Account');
  }
  return response.Account;
}

// Promise-cached so concurrent callers share one in-flight STS request.
// On rejection the cache is invalidated so the next caller can retry.
let accountIdPromise: Promise<string> | undefined;

export function resolveAccountId(): Promise<string> {
  if (!accountIdPromise) {
    accountIdPromise = (
      process.env.ACCOUNT_ID
        ? Promise.resolve(process.env.ACCOUNT_ID)
        : fetchAccountIdFromSts()
    ).catch((err) => {
      accountIdPromise = undefined;
      throw err;
    });
  }
  return accountIdPromise;
}
