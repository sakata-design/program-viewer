本リポジトリでAIエージェント（Claude Code / Codex）が安全かつ効率的に作業するための運用ガイドです。

---

## 0. TL;DR（最短手順）

```bash
pnpm install
pnpm dev                    # localhost:3000 でフルスタック起動
pnpm check && pnpm test && pnpm format
```

---

## 1. プロジェクト概要

カリキュラム・プログラムビューア。学習ロードマップの保存・進捗管理・AIメンター機能を提供するフルスタックWebアプリ。

- **フロントエンド**: React 19 + TypeScript + Vite + Tailwind CSS + Radix UI
- **バックエンド**: Express + tRPC + Drizzle ORM + MySQL
- **テスト**: Vitest
- **フォーマット**: Prettier（2スペース）

---

## 2. ディレクトリ構成

```
program-viewer/
├── client/src/          # React フロントエンド
├── server/              # Express + tRPC バックエンド
├── shared/              # 共有の型・定数（@shared/* で参照）
├── drizzle/             # ORM スキーマ定義
└── curriculum-management-app/  # 管理用の独立アプリ
```

---

## 3. よく使うコマンド

```bash
pnpm install              # 依存関係インストール
pnpm dev                  # フルスタック開発サーバ起動
pnpm build                # 本番ビルド
pnpm check                # TypeScript 型チェック
pnpm test                 # Vitest テスト実行
pnpm format               # Prettier 整形
pnpm db:push              # Drizzle スキーマを DB に反映
```

---

## 4. AIエージェントの作業範囲

### やってよい

- import整理、フォーマット、Lint修正
- テスト追加
- コンポーネント・ルーターのリファクタ

### 事前合意が必要

- 依存パッケージの追加/削除
- tRPC ルーター構造の変更
- Drizzle スキーマ変更（`drizzle/schema.ts`）
- DB マイグレーション実行

### 禁止

- 機密情報の追加（APIキー、`.env` の内容等）
- ビジネス仕様の独断変更

---

## 5. TDD 駆動の開発フロー

```
1. 設計・タスク分解（Plan Mode）
2. ブランチ作成
3. TDDサイクル（Red → Green → Refactor）
4. ローカル検証
5. コミット
6. PR作成
```

---

## 6. 作業の検証方法

コード変更後は以下で自己検証すること。**検証なしでの完了報告は禁止。**

```bash
# 型チェック + テスト + フォーマット
pnpm check && pnpm test && pnpm format

# ビルド確認
pnpm build
```

- UI変更時はブラウザで目視確認
- DB スキーマ変更時は `pnpm db:push` で反映確認

---

## 7. コンパクション指示

コンテキスト圧縮時は以下を必ず保持すること：

- 変更したファイルの一覧とその変更内容の要約
- 実行したテストコマンドとその結果
- 未完了のタスクや次のステップ
- ユーザーから受けた指示や制約（特にフィードバック）
- 現在のブランチ名と作業の目的

---

## 8. 設定・セキュリティ

- 秘密情報は `.env` に置き、コミットしない
- 代表的な環境変数: `DATABASE_URL`, `JWT_SECRET`, `OAUTH_SERVER_URL`, `OWNER_OPEN_ID`
