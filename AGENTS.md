# Repository Guidelines

このドキュメントは、本リポジトリの開発・貢献ルールをまとめたものです。

## プロジェクト構成

- `client/`: Vite + React（Tailwind/Radix UI）。起点は `client/src/main.tsx`。
- `server/`: Express + tRPC。開発時は Vite をミドルウェアで配信、本番は静的配信。起点は `server/_core/index.ts`。
- `shared/`: 共有の型/定数（`@shared/*` で参照）。
- `drizzle/`: Drizzle ORM のスキーマ定義（`drizzle/schema.ts`）。
- `curriculum-management-app/`: 管理用の独立 Vite アプリ（必要ならディレクトリ内で別途 `pnpm install`）。

## 開発・ビルド・テスト

- `pnpm install`: 依存関係をインストール（ルート）。
- `pnpm dev`: フルスタック開発サーバ（Express + Vite）を起動。既定は `http://localhost:3000`（空いていなければ次の空きポート）。
- `cd curriculum-management-app && pnpm install && pnpm dev`: 管理アプリ（別プロセス）を起動。
- `pnpm build`: クライアントを `dist/public` に出力し、サーバを `dist/index.js` にバンドル。Node.js は `20.19+` もしくは `22.12+` を使用。
- `pnpm start`: `dist/` の本番ビルドを起動。
- `pnpm check`: `tsc --noEmit` で型チェック。
- `pnpm test`: Vitest でサーバサイドテストを実行。
- `pnpm format`: Prettier で整形（差分が出たらコミット前に反映）。
- `pnpm db:push`: 現行 `drizzle/schema.ts` を DB に直接反映（`DATABASE_URL` 必須、`drizzle.config.ts` 参照）。

## コーディング規約

- フォーマット: Prettier（2 spaces / セミコロン / 80 cols）。PR 前に `pnpm format`。
- TypeScript: `strict` 有効。公開 API は型を明示し、`any` は極力避ける。
- 命名: React コンポーネントは `PascalCase.tsx`、hook は `useX.ts`、テストは `*.test.ts` / `*.spec.ts`。
- import: `@/*`（client）、`@shared/*`（shared）、`@assets/*`（必要時）を優先して相対パスの深掘りを避ける。
- 依存更新: 依存関係を触った場合は `pnpm-lock.yaml` の更新も含め、差分の意図を PR に書く。

## テスト

- フレームワーク: Vitest（`vitest.config.ts`）、`node` 環境。
- 置き場所: `server/**/*.test.ts` / `server/**/*.spec.ts`。
- 例: `pnpm vitest run server/progress.test.ts`（単体実行）。

## コミット / Pull Request

- コミット: 履歴は `Checkpoint:` 形式と通常の要約が混在。基本は短い命令形で要約し、大きな節目のみ `Checkpoint:` を使用。
- PR: 変更点、検証手順（`pnpm dev` / `pnpm test`）、DB/スキーマ変更の有無（`drizzle/schema.ts` 差分）を明記。UI 変更は必要に応じてスクショ/GIF を添付。

## 設定・セキュリティ

- 秘密情報はローカルの `.env*` に置き、コミットしない（`.gitignore` 対象）。代表: `DATABASE_URL`, `JWT_SECRET`, `OAUTH_SERVER_URL`, `OWNER_OPEN_ID`（`server/_core/env.ts`）。
- `DATABASE_URL` が未設定でもサーバは起動できますが、DB 連携はスキップされます（ログに警告が出ます）。
- 破壊的なスキーマ変更時は dev DB を作り直す。手順:
  1. MySQL で対象の dev DB を `DROP DATABASE` / `CREATE DATABASE` する
  2. `.env` の `DATABASE_URL` が新しい DB を指していることを確認する
  3. `pnpm db:push` を実行して現行スキーマを反映する
  4. 開発サーバを再起動して動作確認する
- ローカル生成物（例: `.manus-logs/`）はコミットに含めない。
