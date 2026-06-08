# MediaHub

JP | [EN](README.md)

## 概要

MediaHubは、AWS上に構築されたサーバーレスメディア管理プラットフォームで、動画コンテンツに対するセマンティック検索、AI駆動のコンテンツ分析、インタラクティブ機能の実装という課題を解決します。このプラットフォームは、ベクトル埋め込みを使用した動画の保存、整理、検索を可能にし、メタデータの自動抽出、クイズとタイムラインの生成、Amazon Bedrockを活用した「Ask AI」会話機能による動画コンテンツとのインタラクションを提供します。このサンプルは、セマンティック検索のためのS3 Vectors、AI埋め込みとコンテンツ生成のためのAmazon Bedrock、SST/Pulumiを使用したサーバーレスアーキテクチャパターンの統合を実証します。

## 免責事項

本サンプルコードはデモ・学習目的で提供されており、本番環境での利用を想定していません。本番利用の前に、ご自身のセキュリティ・コンプライアンス要件に照らしてアーキテクチャとコードを確認し、既知の脆弱性に対応するため依存関係を更新してください。

## アーキテクチャ

![Architecture](docs/architecture/MediaHub.png)

## 要件

- Bun: https://bun.sh/

- AWS認証情報: AWS CLIでの設定と認証情報 https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-files.html

## セットアップ

設定ファイルをコピーしてアプリケーションの設定を作成します：

`cp stages.config.sample.ts stages.config.ts`

## デプロイメント

### 1. ステージングと本番

プロジェクトのルートで実行：

`bun install`
`bun sst deploy --stage <stage>`

`<stage>`の可能な値は`dev`、`stag`、または`prod`として定義されています。例として、`stag`の可能な設定は以下の通りです：

デフォルトユーザーは`admin`で、初期パスワードは`stages.config.ts`のステージで設定されたメールアドレスに自動的に送信されます。

### 2. 開発モード

1. `stages.config.ts`を開くか、`stages.config.sample.ts`からコピーします。

2. `dev`セクションを必要な値で編集します。

3. ルートフォルダで`bun dev`を実行して開始します。

開発モードは、フロントエンドとバックエンドコンポーネントの開発を可能にするために最小限のAWSリソースをデプロイします。Webアプリケーションには http://localhost:5173/ でアクセスできます。

フレームワークの使用方法の詳細については、https://sst.dev/ をご覧ください。

#### 2.2 ユニットテストの実行

実行するには、`bun test`を実行します。

testフォルダにbunでテストを追加します。

## 古いバージョンからのアップグレード

アップグレードはその場での `bun sst deploy` では反映できないインフラ変更を含むことがあります（SST v3→v4 の provider 更新や、S3 Vectors が同じバケット名を再利用するネイティブリソースに移行した等）。これは使い捨て可能なサンプルアプリなので、ステージを削除して作り直します。新コードを pull する**前**に `sst remove` を実行し、旧コードに、新コードがもう宣言していないリソースを削除させてください：

```bash
AWS_REGION=<region> bun sst remove --stage <stage>   # 旧チェックアウトのまま
git pull && bun install
AWS_REGION=<region> bun sst deploy --stage <stage>
```

 ## セキュリティ

  詳細は [CONTRIBUTING](CONTRIBUTING.md#security-issue-notifications) を参照してください。

  ## ライセンス

  本ライブラリは MIT-0 ライセンスの下で提供されます。詳細は LICENSE ファイルを参照してください。
  