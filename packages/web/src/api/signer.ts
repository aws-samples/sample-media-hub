// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import { Sha256 } from '@aws-crypto/sha256-js';
import { SignatureV4 } from '@smithy/signature-v4';
import type { AwsCredentialIdentity, HttpRequest } from '@smithy/types';

export function decodeLambdaBuffer(
  uint8array: AllowSharedBufferSource | undefined,
) {
  return new TextDecoder('utf-8').decode(uint8array);
}

export async function signV4Request(
  base: string,
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH',
  service: string,
  // biome-ignore lint/suspicious/noExplicitAny: bare bones input
  input?: any,
  contentType?: string,
  overrideCredentials?: AwsCredentialIdentity,
  region?: string,
  customHeaders?: Record<string, string>,
) {
  let credentials: AwsCredentialIdentity | undefined = overrideCredentials;
  const whitelist = [import.meta.env.VITE_APP_API_URL];
  const authModule = import('../stores/auth').then((authModule) => authModule);

  if (!credentials) {
    credentials = await (await authModule).AuthStore().getCredentials();
  }

  if (!credentials) return new Error('Not authorized');

  const idToken = (await authModule)
    .AuthStore()
    .session?.tokens?.idToken?.toString();
  const url = new URL(path, base);

  const query: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    query[key] = value;
  });

  const body =
    method === 'GET' || method === 'DELETE'
      ? undefined
      : input
        ? JSON.stringify(input)
        : undefined;

  const request: HttpRequest = {
    hostname: url.hostname,
    path: url.pathname,
    query: Object.keys(query).length > 0 ? query : undefined,
    method,
    headers: {
      Host: url.hostname,
    },
    body,
    protocol: url.protocol,
  };

  const signer = new SignatureV4({
    credentials,
    region: region ?? import.meta.env.VITE_APP_REGION ?? process.env.AWS_REGION,
    service,
    sha256: Sha256,
  });

  const signedRequest = await signer.sign(request);

  if (signedRequest.headers) {
    signedRequest.headers['Cognito-Id-Token'] = idToken ?? '';
    signedRequest.headers['content-type'] = contentType || 'application/json';
    signedRequest.headers.accept = contentType || 'application/json';
    if (customHeaders) {
      Object.assign(signedRequest.headers, customHeaders);
    }
  }

  try {
    if (whitelist.includes(`${url.origin}/`)) {
      const fetchReq = await fetch(url, {
        headers: signedRequest.headers as Record<string, string>,
        body,
        method,
      });
      return fetchReq;
    } else {
      throw new Error('There was an error signing the request');
    }
  } catch (e) {
    console.error(e);
  }
}
