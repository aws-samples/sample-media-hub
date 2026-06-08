// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

interface Items {
  label: string;
  icon: string;
  to: string;
}

export interface Model {
  label?: string;
  visible?: boolean;
  to?: string;
  class?: string;
  target?: string;
  url?: string;
  icon?: string;
  items?: Items[];
}

export enum LanguageCode {
  EN_US = 'en-US',
  JA_JP = 'ja-JP',
}
