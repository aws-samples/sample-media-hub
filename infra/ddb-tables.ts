// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

interface CreateTableOptions {
  name: string;
  args: sst.aws.DynamoArgs;
}

function createTable(options: CreateTableOptions) {
  const table = new sst.aws.Dynamo(options.name, options.args);
  return table;
}

/**
 * media-hub table
 * id, ... < fields >
 */
export const mediaHubTable = createTable({
  name: 'media-hub',
  args: {
    fields: {
      PK: 'string',
      SK: 'string',
    },
    primaryIndex: { hashKey: 'PK', rangeKey: 'SK' },
    deletionProtection: $app.stage === 'prod' ? true : undefined,
    transform: {
      table: {
        serverSideEncryption: { enabled: true },
      },
    },
  },
});
