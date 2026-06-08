# MediaHub

[JP](README.ja.md) | EN

## Overview

MediaHub is a serverless media management platform built on AWS that solves the challenge of implementing semantic search, AI-powered content analysis, and interactive features for video content. The platform enables users to store, organize, and search videos using vector embeddings, automatically extract metadata, generate quizzes and timelines, and interact with video content through "Ask AI" conversational capabilities powered by Amazon Bedrock. This sample demonstrates the integration of S3 Vectors for semantic search, Amazon Bedrock for AI embeddings and content generation, and serverless architecture patterns using SST/Pulumi.

## Disclaimer
`
This sample code is provided for demonstration and educational purposes only and
is not intended for production use. Review the architecture and code against your
own security and compliance requirements, and update dependencies to address any
known vulnerabilities before any production use.

## Architecture

![Architecture](docs/architecture/MediaHub.png)

## Requirements

- Bun: https://bun.sh/

- AWS Credentials: Configuration and credentials with AWS CLI https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-files.html

## Setup

Create a configuration of the application by copying the config file:

`cp stages.config.sample.ts stages.config.ts`

## Deployment

### 1. Staging and Production

At the root of the project run:

`bun install`
`bun sst deploy --stage <stage>`

The possible values for `<stage>` are defined as `dev`, `stag` or `prod`. As an example, here is a possible configuration for `stag`:

The default user is `admin` and the initial password is sent automatically to the configured email in the stage at `stages.config.ts`.

### 2. Dev mode

1. Open the `stages.config.ts` or copy it from the `stages.config.sample.ts`.

2. Edit the `dev` section with your required values.

3. Start by executing `bun dev` in the root folder.

Dev mode deploys minimum AWS resources to allow the development of the front and backend components. You can access the web application at http://localhost:5173/

For more information on how to use the framework, please visit https://sst.dev/.

#### 2.2 Run unit tests

To run, execute `bun test`.

Add test with bun in the test folder.

## Upgrading from an older version

Upgrades can change infrastructure in ways an in-place `bun sst deploy` can't
reconcile (e.g. the SST v3→v4 provider bump, or S3 Vectors moving to a native
resource that reuses the same bucket name). This is a disposable sample app, so
just tear the stage down and redeploy. Run `sst remove` **before** pulling, so
the old code can delete resources that the new code no longer declares:

```bash
AWS_REGION=<region> bun sst remove --stage <stage>   # on the OLD checkout
git pull && bun install
AWS_REGION=<region> bun sst deploy --stage <stage>
```

## Security

See [CONTRIBUTING](CONTRIBUTING.md#security-issue-notifications) for more information.

## License

This library is licensed under the MIT-0 License. See the LICENSE file.
