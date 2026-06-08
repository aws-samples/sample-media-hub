// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { Resource } from 'sst/resource';
import { ddb } from '../../aws/clients';

export async function CreateItem(Item: Record<string, unknown>) {
  const command = new PutCommand({
    TableName: Resource['media-hub'][0].name,
    Item,
  });
  await ddb().documentClient.send(command);
  return Item;
}

export async function UpdateItem(
  key: Record<string, unknown>,
  updateExpression: string,
  expressionAttributeNames?: Record<string, string>,
  expressionAttributeValues?: Record<string, unknown>,
  conditionExpression?: string,
) {
  const command = new UpdateCommand({
    TableName: Resource['media-hub'][0].name,
    Key: key,
    UpdateExpression: updateExpression,
    ExpressionAttributeNames: expressionAttributeNames,
    ExpressionAttributeValues: expressionAttributeValues,
    ConditionExpression: conditionExpression,
    ReturnValues: 'ALL_NEW',
  });
  const response = await ddb().documentClient.send(command);
  return response.Attributes;
}

export async function GetItem(key: Record<string, unknown>) {
  const command = new GetCommand({
    TableName: Resource['media-hub'][0].name,
    Key: key,
  });
  const response = await ddb().documentClient.send(command);
  return response.Item || null;
}

export async function ScanItems(
  filterExpression?: string,
  expressionAttributeValues?: Record<string, unknown>,
) {
  const command = new ScanCommand({
    TableName: Resource['media-hub'][0].name,
    FilterExpression: filterExpression,
    ExpressionAttributeValues: expressionAttributeValues,
  });
  const response = await ddb().documentClient.send(command);
  return response.Items || [];
}

export async function DeleteItem(
  key: Record<string, unknown>,
  conditionExpression?: string,
  expressionAttributeValues?: Record<string, unknown>,
): Promise<void> {
  const command = new DeleteCommand({
    TableName: Resource['media-hub'][0].name,
    Key: key,
    ConditionExpression: conditionExpression,
    ExpressionAttributeValues: expressionAttributeValues,
  });
  await ddb().documentClient.send(command);
}
