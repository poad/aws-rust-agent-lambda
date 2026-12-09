<!-- markdownlint-disable MD041 -->
<!-- markdownlint-disable MD033 -->
<!-- markdownlint-disable MD013 -->

# AWS Rust Agent Lambda

AWS Bedrock 上で動作する Rust 製の AI エージェントを、AWS Lambda (ストリーミングレスポンス) および CloudFront + S3 ホスティングのフロントエンドとともに構築するプロジェクトです。

バックエンドは [Strands Harness SDK](https://strandsagents.com) の Rust 版を採用し、Bedrock モデルおよび AWS ドキュメント MCP サーバーをツールとして利用します。フロントエンドは [Solid 2.0](https://v2.solidjs.com) + Vite + Tailwind CSS で構築されており、CDK (TypeScript) でインフラ全体を定義・デプロイします。

パッケージマネージャーは **pnpm** を使用します。

## アーキテクチャ

```plaintext
ユーザー
  │
  ▼
CloudFront (OAC) + S3  ──> フロントエンド (Solid 2.0)
  │
  │ /api/*
  ▼
Lambda Function URL (AWS IAM)  ──> Rust Lambda (Strands SDK)
                                     │
                                     ├─ Bedrock (Application Inference Profile)
                                     └─ AWS ドキュメント MCP サーバー
```

- **フロントエンド**: Solid 2.0 + Vite、S3 + CloudFront (Origin Access Control) でホスティング
- **API**: Lambda Function URL (AWS IAM 認証、ストリーミングレスポンスモード)
- **バックエンド**: Rust / Strands Harness SDK、Bedrock モデル、AWS ドキュメント MCP サーバー
- **インフラ**: AWS CDK (TypeScript)、cargo-lambda-cdk の `RustFunction`

## ディレクトリ構成

```plaintext
.
├── backend/                 # バックエンド (CDK + Rust Lambda)
│   ├── cdk.json             # CDK アプリ設定
│   ├── lib/                 # CDK スタック定義
│   ├── lambda/              # Rust Lambda 関数 (Cargo)
│   ├── function/            # CloudFront 関数
│   └── package.json
├── frontend/                # フロントエンド (Solid 2.0 + Vite)
│   ├── src/
│   ├── vite.config.ts
│   └── package.json
├── package.json             # ルート (pnpm ワークスペース)
├── pnpm-workspace.yaml      # pnpm ワークスペース定義
└── github_pull_request.md   # プルリクエスト用テンプレート出力
```

## 前提条件

- [Node.js](https://nodejs.org/) (v26 以上推奨)
- [pnpm](https://pnpm.io/) (v12 以上推奨)
- [Rust](https://www.rust-lang.org/) および [cargo-lambda](https://www.cargo-lambda.info/)
- AWS CLI の認証設定 (`aws login` など)
- AWS CDK CLI (`pnpm add -g aws-cdk` など)

## セットアップ

### 依存関係のインストール

ルートディレクトリで実行します：

```bash
pnpm install
```

### バックエンドのビルド

```bash
cd backend
pnpm install
pnpm run build   # TypeScript コンパイル + Rust Lambda ビルド
```

### フロントエンドのビルド

```bash
cd frontend
pnpm install
pnpm run build   # Vite ビルド (dist/client に出力)
```

## 利用可能なスクリプト

ルートディレクトリで実行します（pnpm ワークスペース全体に適用）。

| スクリプト | 説明 |
| --- | --- |
| `pnpm install` | 全ワークスペースの依存関係をインストール |
| `pnpm run build` | 全ワークスペースをビルド |
| `pnpm run lint` | 全ワークスペースでフォーマット・リンタチェック |
| `pnpm run lint-fix` | 全ワークスペースでフォーマット・リンタ自動修正 |
| `pnpm run test` | 全ワークスペースでテスト実行 |

バックエンド固有のスクリプトは `backend/`、フロントエンド固有のスクリプトは `frontend/` の `package.json` に定義されています。

## デプロイ

CDK スタックをデプロイします（`backend/` ディレクトリで実行）：

```bash
cd backend
pnpm run cdk deploy
```

スタックは以下を作成・更新します：

- S3 バケット (フロントエンドアセット用)
- CloudFront ディストリビューション (Origin Access Control)
- Lambda 関数 (Rust, ARM 64, ストリーミングレスポンス)
- Lambda Function URL (AWS IAM 認証)
- IAM ロール・ポリシー (Bedrock 呼び出し、CloudWatch ログ)

## 環境変数

Lambda 関数で利用する主な環境変数：

| 変数 | 説明 | 例 |
| --- | --- | --- |
| `BEDROCK_MODEL` | Bedrock モデル ID / Application Inference Profile ARN | `global.amazon.ergo-1.0` |

CDK スタックでは `applicationInferenceProfileArn` プロパティで指定可能です。

## 開発フロー

1. コード変更後、`pnpm run lint-fix` でフォーマットとリンタを修正
2. `pnpm run build` でビルドを確認
3. `pnpm run test` でテストを実行
4. `cd backend && pnpm run cdk deploy` でデプロイ

## ライセンス

MIT License
