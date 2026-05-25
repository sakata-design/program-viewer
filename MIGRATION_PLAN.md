# curriculum-management-app → Manus (curriculum-viewer) 完全移行計画

## 目次

1. [プロジェクト概要と移行方針](#1-プロジェクト概要と移行方針)
2. [現状分析：両プロジェクト比較](#2-現状分析両プロジェクト比較)
3. [AI機能の特定と除外範囲](#3-ai機能の特定と除外範囲)
4. [移行対象機能の完全一覧](#4-移行対象機能の完全一覧)
5. [技術スタック差分と統合方針](#5-技術スタック差分と統合方針)
6. [型定義（Types）の移行計画](#6-型定義typesの移行計画)
7. [フェーズ別実装計画](#7-フェーズ別実装計画)
8. [ファイル単位の詳細作業リスト](#8-ファイル単位の詳細作業リスト)
9. [デザイン移植の詳細仕様](#9-デザイン移植の詳細仕様)
10. [テスト計画](#10-テスト計画)
11. [リスクと対策](#11-リスクと対策)

---

## 1. プロジェクト概要と移行方針

### 移行元（Source）

- **プロジェクト**: `curriculum-management-app`（Google AI Studioで作成）
- **場所**: `/home/user/curriculum-viewer/curriculum-management-app/`
- **特徴**: Tailwind CSS CDN + Google Gemini AI統合 + プログラム管理の全機能

### 移行先（Target）

- **プロジェクト**: `curriculum-viewer`（Manus プラットフォーム）
- **場所**: `/home/user/curriculum-viewer/`（ルートプロジェクト）
- **特徴**: Vite + React 19 + Tailwind CSS v4 + shadcn/ui + Express サーバー

### 移行方針

| 原則                          | 詳細                                                                   |
| ----------------------------- | ---------------------------------------------------------------------- |
| **AI機能は絶対に移植しない**  | ChatPanel, CourseConsultationModal, `@google/genai` 依存は一切含めない |
| **デザインは完全に再現する**  | curriculum-management-appのUI/UXをピクセル単位でManus環境に再現        |
| **非AI機能は全て移植する**    | ロードマップ、CSV出力、バッファ設定、進捗管理、ガイド等を完全移植      |
| **Manusの既存基盤を活用する** | shadcn/ui、Viteビルド、Expressサーバー等の基盤はそのまま利用           |
| **段階的に移行する**          | 破壊的変更を避け、フェーズ毎に動作確認しながら進める                   |

---

## 2. 現状分析：両プロジェクト比較

### 2.1 機能比較表

| 機能                     | curriculum-management-app                                            | curriculum-viewer (現Manus)      | 対応         |
| ------------------------ | -------------------------------------------------------------------- | -------------------------------- | ------------ |
| コース選択画面           | Track/Timeline レイアウト                                            | シンプルカード型                 | **書き換え** |
| サイドバー               | 進捗バー + 完了マーク + 読む/課題ラベル                              | シンプルツリー構造               | **書き換え** |
| MarkdownRenderer         | 完全版（画像プレビュー、コードコピー、LinkCard、YouTube、Details等） | 基本版（HTMLベース）             | **書き換え** |
| ヘッダー                 | 完了/未完了ボタン + AIレビューリンク + ダークモード                  | タイトル + 戻る + ダークモード   | **書き換え** |
| ページネーション         | カード型Prev/Next + Finish（コース一覧へ戻る）                       | シンプルPrev/Next + インデックス | **書き換え** |
| 進捗管理                 | LocalStorage保存 + コース別進捗                                      | なし                             | **新規追加** |
| ロードマップ生成         | 開始日/時間設定→日付計算→テーブル表示                                | なし                             | **新規追加** |
| CSVダウンロード          | UTF-8 BOM対応CSV出力                                                 | なし                             | **新規追加** |
| バッファ設定             | プリセット + スライダー + 一括適用                                   | なし                             | **新規追加** |
| 工数見積もりガイド       | 教育的モーダルコンテンツ                                             | なし                             | **新規追加** |
| 学習の進め方ガイド       | 3ステップガイド + 画像 + 外部リンク                                  | なし                             | **新規追加** |
| Track（学習パス）管理    | Android/Java/QAトラック定義                                          | なし                             | **新規追加** |
| キーボードショートカット | ← → + Cmd+B                                                          | なし                             | **新規追加** |
| 内部リンクナビゲーション | Markdown内リンク → アプリ内遷移                                      | なし                             | **新規追加** |
| AI チャットメンター      | Gemini 3.0 Flash Streaming                                           | なし                             | **除外**     |
| AI キャリア相談          | Gemini 3.0 Flash Streaming                                           | なし                             | **除外**     |

### 2.2 コンポーネントアーキテクチャ比較

**curriculum-management-app（移行元）**:

```
App.tsx (ルートコンポーネント・全状態管理)
├── SelectScreen.tsx (Track型コース選択)
│   ├── StartGuideModal.tsx
│   ├── RoadmapModal.tsx (←SelectScreenからも起動)
│   │   ├── EstimationGuideModal.tsx
│   │   └── BufferSettingsModal.tsx
│   └── CourseConsultationModal.tsx [AI - 除外]
├── Sidebar.tsx (進捗表示付き)
├── Header (App.tsx内にインライン)
├── MarkdownRenderer.tsx (完全版)
│   ├── ImagePreview (画像ズーム)
│   ├── YouTubeEmbed
│   ├── LinkCard
│   ├── CodeBlock (コピー機能)
│   └── Table
├── Pagination (App.tsx内にインライン)
├── ChatPanel.tsx [AI - 除外]
└── RoadmapModal.tsx (メイン画面からも起動)
    ├── EstimationGuideModal.tsx
    └── BufferSettingsModal.tsx
```

**curriculum-viewer（現Manus・移行先）**:

```
App.tsx (Router + Provider)
├── Home.tsx (ページコンポーネント・状態管理)
│   ├── SelectScreen.tsx
│   ├── ViewerHeader.tsx
│   ├── Sidebar.tsx
│   ├── MarkdownRenderer.tsx
│   └── Pagination.tsx
├── NotFound.tsx
├── ErrorBoundary.tsx
└── ui/ (80+ shadcn/ui コンポーネント)
```

---

## 3. AI機能の特定と除外範囲

### 3.1 除外するファイル（絶対に移植しない）

| ファイル                                 | AI機能              | 理由                      |
| ---------------------------------------- | ------------------- | ------------------------- |
| `components/ChatPanel.tsx`               | AI チャットメンター | Google Gemini API直接依存 |
| `components/CourseConsultationModal.tsx` | AI キャリア相談     | Google Gemini API直接依存 |

### 3.2 除外するUI要素

| 場所               | UI要素                                     | 対応                                |
| ------------------ | ------------------------------------------ | ----------------------------------- |
| `App.tsx` ヘッダー | 「質問」ボタン (MessageSquare + Cmd+K)     | **削除**                            |
| `App.tsx` ヘッダー | 「レビュー」リンク (AI Studio外部リンク)   | **保持** (AI機能ではなく外部リンク) |
| `App.tsx`          | `ChatPanel` コンポーネントのimportと使用   | **削除**                            |
| `App.tsx`          | `isChatOpen` state と関連ロジック          | **削除**                            |
| `App.tsx`          | Cmd+K キーボードショートカット             | **削除**                            |
| `SelectScreen.tsx` | 「迷っている方へ」ボタン                   | **削除**                            |
| `SelectScreen.tsx` | `CourseConsultationModal` の import と使用 | **削除**                            |
| `types.ts`         | `ChatMessage` 型                           | **削除**                            |

### 3.3 除外する依存パッケージ

| パッケージ      | 用途           |
| --------------- | -------------- |
| `@google/genai` | Gemini API SDK |

### 3.4 保持する「AI関連だが非AI」要素

| 要素                                | 理由                                                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| AIレビューツールへの外部リンク      | これはAI **機能**ではなく外部サイトへのリンク。ユーザーの利便性のため保持                                              |
| StartGuideModal内のAIレビューリンク | 同上                                                                                                                   |
| MarkdownRenderer の `isChat` prop   | チャット用途は削除するが、コード自体は`isChat=false`のデフォルトで残しても害はない。ただしシンプル化のため**削除推奨** |

---

## 4. 移行対象機能の完全一覧

### 4.1 コア機能（必須移植）

#### A. コース選択 & Track管理

- [x] Track定義（Android/Java/QAトラック）
- [x] Track単位のタイムラインレイアウト
- [x] コースカードの進捗表示（完了数/全項目数）
- [x] 完了コースの表示（CheckCircle）
- [x] 進行中コースの表示（PlayCircle + カウント）
- [x] 未開始コースの番号表示
- [x] ロックされたコース（disabled）の表示
- [x] ステップバイステップの縦タイムライン

#### B. プログラム表示

- [x] GitHubからの動的コンテンツ取得
- [x] Markdownレンダリング（完全版）
  - ヘッダー (H1-H4) + デザイン（H3にインジケーターバー）
  - リスト（順序/非順序/タスクリスト・チェックボックス）
  - コードブロック（言語表示 + コピーボタン）
  - テーブル（アラインメント対応）
  - 画像（ズームプレビュー付き + キャプション）
  - YouTube埋め込み（サムネイル + 再生ボタン）
  - LinkCard（単独行リンクのリッチ表示）
  - 引用（ブロッククォート）
  - 水平線
  - Details/Summary（折りたたみセクション）
  - インラインフォーマッティング（太字, コード, リンク, 画像）
  - 自動リンク検出（URLの自動リンク化）
- [x] Markdownコピーボタン（ドキュメント全体コピー）
- [x] 内部リンクナビゲーション（Markdown内リンク → アプリ内遷移）
- [x] 画像パス解決（相対/絶対/ルート相対）

#### C. ナビゲーション

- [x] サイドバー（進捗表示付き）
  - Overall Progressバー（%表示）
  - 章別の完了カウント
  - 項目の完了アイコン（CheckCircle）
  - 現在選択中のハイライト
  - 「読む」/「課題」ラベル（hasAssignment対応）
  - コース一覧へ戻るボタン
- [x] ヘッダー
  - コース名 + 現在の項目タイトル
  - メニューボタン（サイドバートグル）
  - ダークモードトグル
  - 完了/未完了マークボタン
  - AIレビューツールリンク（外部リンク）
- [x] ページネーション（カード型）
  - Previous/Next（タイトル表示付き）
  - 最終項目は「Finish → コース一覧に戻る」

#### D. 進捗管理

- [x] LocalStorage による進捗永続化
- [x] コース別完了アイテムID管理
- [x] 完了/未完了のトグル機能
- [x] 進捗率の自動計算
- [x] コース選択時の未完了項目自動選択

#### E. ロードマップ生成

- [x] RoadmapModal（学習プランニングモーダル）
  - 学習開始日の設定（date picker）
  - 1日の学習時間設定（スライダー: 15-300分）
  - 項目ごとの時間見積もり表示（個別編集可能）
  - 累積時間の自動計算
  - 目標完了日の自動算出（曜日表示）
  - チャプターヘッダー（コース名 :: 章名の分離表示）
  - 完了ダッシュボード（目標日 + 総工数 + 日数）
- [x] CSVダウンロード
  - UTF-8 BOM対応
  - カラム：No., 章, 項目, 所要工数(分), 理想開始日, 目標完了日, 実際の終了日, 課題提出PRURL
- [x] バッファ設定モーダル
  - プリセット（1.2x / 1.5x / 2.0x）
  - カスタムスライダー（1.0x - 3.0x）
  - 一括適用 + リセット
- [x] 工数見積もりガイドモーダル

#### F. ガイド機能

- [x] StartGuideModal（学習の進め方 3ステップ）
  - 画像表示（GitHub Raw + エラーハンドリング + リトライ）
  - ステップ1: ロードマップ作成・CSV DL
  - ステップ2: スプレッドシートへのインポート
  - ステップ3: 学習と記録（AIレビューツールリンク含む）
- [x] EstimationGuideModal（工数見積もりの極意）

#### G. UX機能

- [x] ダークモード（localStorage永続化 + システム設定検出）
- [x] レスポンシブデザイン（モバイル/デスクトップ）
- [x] キーボードショートカット（← → ナビゲーション, Cmd+B サイドバー）
- [x] スケルトンローディング（コンテンツ読み込み中）
- [x] スムーズスクロール（項目切替時のtop復帰）

---

## 5. 技術スタック差分と統合方針

### 5.1 スタック比較

| 項目             | curriculum-management-app           | curriculum-viewer (Manus)           | 統合方針                          |
| ---------------- | ----------------------------------- | ----------------------------------- | --------------------------------- |
| React            | 19.2.3 (CDN/ESM)                    | 19.2.1 (npm)                        | Manus版を使用                     |
| TypeScript       | 5.2.2                               | 5.6.3                               | Manus版を使用                     |
| Tailwind CSS     | **3.4.1 (CDN)**                     | **4.1.14 (Vite plugin)**            | **Manus版 (v4) に合わせて変換**   |
| ビルドツール     | Vite 5.1.4 (dev)                    | Vite 7.1.7                          | Manus版を使用                     |
| UIコンポーネント | なし（自前実装）                    | shadcn/ui (80+)                     | shadcn/uiを活用可能               |
| アイコン         | Lucide React 0.562.0                | Lucide React 0.453.0                | Manus版を使用（互換性あり）       |
| HTTPクライアント | fetch API                           | axios                               | **fetch APIに統一**（シンプル化） |
| ルーティング     | なし（state管理）                   | wouter                              | wouter維持                        |
| フォント         | Inter + Noto Sans JP (Google Fonts) | Geist Sans + Inter + JetBrains Mono | **Noto Sans JP を追加**           |

### 5.2 Tailwind CSS v3 → v4 変換ガイド

curriculum-management-appはTailwind CSS v3 CDN版を使用しているが、ManusはTailwind CSS v4（Vite plugin）を使用。以下の変換が必要：

| v3 (Source)                   | v4 (Target)                   | 備考                             |
| ----------------------------- | ----------------------------- | -------------------------------- |
| `dark:bg-gray-900`            | `dark:bg-gray-900`            | ダーク系クラスはそのまま利用可能 |
| `animate-in fade-in`          | カスタムCSS / framer-motion   | Tailwind v4ではanimate-in非標準  |
| `group-hover/img:opacity-100` | `group-hover/img:opacity-100` | Arbitrary variant → 同一         |
| `text-[10px]`                 | `text-[10px]`                 | Arbitrary value → 同一           |
| `before:content-['']`         | `before:content-['']`         | 同一                             |

**重要**: Tailwind v4ではデフォルトでCSS変数ベースのテーマシステムに変わっているため、`index.css`内の`@theme`ディレクティブでカラーを適切に定義する必要がある。既存のManus `index.css`のカラーパレットを維持しつつ、curriculum-management-appで使用されている灰色系（gray-100〜gray-900）がTailwind v4で正しく動作することを確認する。

### 5.3 フォント統合

**追加が必要**:

```css
/* index.css に追加 */
@import url("https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap");
```

**font-family設定**:

```css
font-family: "Inter", "Noto Sans JP", sans-serif;
```

---

## 6. 型定義（Types）の移行計画

### 6.1 現行 Manus types (`shared/types.ts`)

```typescript
// 現行 - 保持
interface Course { id, title, description, owner, repo, branch, icon? }
interface CurriculumItem { id, title, path }
interface Chapter { id, title, items: CurriculumItem[] }
interface CurriculumIndex { curriculumId, title, chapters: Chapter[] }
interface FlatItem { chapterId, chapterTitle, item: CurriculumItem }
interface AppState { ... }
```

### 6.2 curriculum-management-app types

```typescript
// 追加が必要な型
interface Course {
  // 追加フィールド:
  color: string; // Trackカードの色
  desc: string; // 短い説明
  disabled?: boolean; // 準備中フラグ
}

interface Track {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  courseIds: string[];
}

interface CurriculumItem {
  // 追加フィールド:
  estimatedMinutes?: number; // ロードマップ用時間見積もり
  hasAssignment?: boolean; // 課題フラグ
}

// 追加する型
enum ViewState {
  SELECT,
  LOADING,
  MAIN,
  ERROR,
}
```

### 6.3 統合方針

`shared/types.ts` を以下のように拡張する：

```typescript
// Course型の拡張
export interface Course {
  id: string;
  title: string;
  description: string; // 既存の長い説明
  desc?: string; // 短い説明（Track表示用）
  owner: string;
  repo: string;
  branch: string;
  icon?: string; // emoji or icon name
  color?: string; // Track色
  disabled?: boolean; // 準備中フラグ
}

// CurriculumItem型の拡張
export interface CurriculumItem {
  id: string;
  title: string;
  path: string;
  estimatedMinutes?: number;
  hasAssignment?: boolean;
}

// CurriculumIndex型の拡張（descriptionフィールド追加）
export interface CurriculumIndex {
  curriculumId: string;
  title: string;
  description?: string;
  chapters: Chapter[];
}

// 新規追加
export interface Track {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  courseIds: string[];
}

export enum ViewState {
  SELECT = "SELECT",
  LOADING = "LOADING",
  MAIN = "MAIN",
  ERROR = "ERROR",
}
```

---

## 7. フェーズ別実装計画

### Phase 1: 基盤整備（型定義・定数・サービス層）

**目標**: データモデルとAPI層をcurriculum-management-app準拠に更新

| #   | 作業                   | ファイル                   | 内容                                                                                                                        |
| --- | ---------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | 型定義の拡張           | `shared/types.ts`          | Course, CurriculumItem, CurriculumIndexの拡張、Track, ViewState の追加                                                      |
| 1.2 | 定数の更新             | `shared/const.ts`          | COURSES配列をcurriculum-management-app版に更新（color, desc, disabled追加）、TRACKS配列の追加、getIconComponentヘルパー追加 |
| 1.3 | GitHub Service書き換え | `client/src/lib/github.ts` | fetchCurriculum, fetchMarkdown, resolveImageUrlをcurriculum-management-app版に統合。axiosからfetch APIに変更                |
| 1.4 | フォント追加           | `client/src/index.css`     | Noto Sans JP のインポート追加                                                                                               |

**動作確認**: 型エラーなし、既存機能が壊れないこと

---

### Phase 2: コアUIの書き換え（デザイン完全移植）

**目標**: 全コンポーネントをcurriculum-management-appのデザインに書き換え

| #   | 作業                       | ファイル                                     | 内容                                                                                                                                                     |
| --- | -------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2.1 | App.tsx のリファクタリング | `client/src/pages/Home.tsx`                  | curriculum-management-appのApp.tsxの構造に書き換え。ViewState管理、進捗管理、ダークモード、キーボードショートカットを統合                                |
| 2.2 | SelectScreen 書き換え      | `client/src/components/SelectScreen.tsx`     | Track型タイムラインレイアウトに完全書き換え。StartGuideModal・RoadmapModalの統合                                                                         |
| 2.3 | Sidebar 書き換え           | `client/src/components/Sidebar.tsx`          | 進捗バー、完了マーク、読む/課題ラベル、章別カウントを追加                                                                                                |
| 2.4 | MarkdownRenderer 書き換え  | `client/src/components/MarkdownRenderer.tsx` | curriculum-management-app版の完全なレンダラーに書き換え（ImagePreview, YouTubeEmbed, LinkCard, CodeBlock, Table, Details/Summary, Markdownコピーボタン） |
| 2.5 | Header 統合                | `client/src/components/ViewerHeader.tsx`     | 完了/未完了ボタン、AIレビューリンク、ダークモードトグルを追加。curriculum-management-appのヘッダーデザインを完全移植                                     |
| 2.6 | Pagination 書き換え        | `client/src/components/Pagination.tsx`       | カード型Prev/Nextに書き換え。タイトルプレビュー、最終項目のFinish対応                                                                                    |

**動作確認**: 全画面がcurriculum-management-appと同一のデザインで表示されること

---

### Phase 3: 新機能コンポーネントの追加

**目標**: curriculum-management-appの高度な機能を全て移植

| #   | 作業                          | ファイル                                         | 内容                                                                              |
| --- | ----------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------- |
| 3.1 | RoadmapModal 新規作成         | `client/src/components/RoadmapModal.tsx`         | curriculum-management-app版をそのまま移植。開始日/時間設定、テーブル表示、CSV出力 |
| 3.2 | BufferSettingsModal 新規作成  | `client/src/components/BufferSettingsModal.tsx`  | プリセット選択 + スライダー + 一括適用をそのまま移植                              |
| 3.3 | EstimationGuideModal 新規作成 | `client/src/components/EstimationGuideModal.tsx` | 工数見積もりガイドをそのまま移植                                                  |
| 3.4 | StartGuideModal 新規作成      | `client/src/components/StartGuideModal.tsx`      | 学習の進め方ガイドをそのまま移植（画像エラーハンドリング含む）                    |

**動作確認**: 各モーダルが正常に開閉し、CSVダウンロードが動作すること

---

### Phase 4: 状態管理・進捗機能の統合

**目標**: 進捗管理とロードマップ機能の完全動作

| #   | 作業                     | ファイル                                 | 内容                                                                            |
| --- | ------------------------ | ---------------------------------------- | ------------------------------------------------------------------------------- |
| 4.1 | 進捗管理の統合           | `client/src/pages/Home.tsx`              | LocalStorage進捗管理（保存・読み込み・トグル）をHome.tsxに統合                  |
| 4.2 | 未完了項目の自動選択     | `client/src/pages/Home.tsx`              | コース選択時に最初の未完了項目を自動選択するロジック                            |
| 4.3 | 内部リンクナビゲーション | `client/src/pages/Home.tsx`              | handleInternalLinkClickの実装（Markdown内リンクからアプリ内遷移）               |
| 4.4 | Selectscreen進捗連携     | `client/src/components/SelectScreen.tsx` | コース全項目数のフェッチ、進捗表示、COMPLETED/IN_PROGRESS/NOT_STARTEDの状態表示 |
| 4.5 | ロードマップ連携         | `client/src/components/SelectScreen.tsx` | Track選択 → 複数コースのcurriculum取得 → マージ → RoadmapModal起動              |

**動作確認**: 進捗が保存・復元され、ロードマップ機能が完全動作すること

---

### Phase 5: UX仕上げ・最終調整

**目標**: ポリッシュとエッジケースの対応

| #   | 作業                  | ファイル                                 | 内容                                                                |
| --- | --------------------- | ---------------------------------------- | ------------------------------------------------------------------- |
| 5.1 | ダークモード完全対応  | 全ファイル                               | 全コンポーネントのdark:クラスが正しく動作することを検証             |
| 5.2 | レスポンシブ対応確認  | 全ファイル                               | モバイル/タブレット/デスクトップでの表示を全画面で検証              |
| 5.3 | Track間カード高さ揃え | `client/src/components/SelectScreen.tsx` | useLayoutEffectによるデスクトップ時のカードヘッダー高さ調整ロジック |
| 5.4 | スクロールバー非表示  | `client/src/index.css`                   | スクロールバーを非表示にするCSS追加                                 |
| 5.5 | エラーハンドリング    | 全ファイル                               | ネットワークエラー、データ不整合時の適切なフォールバック            |
| 5.6 | 不要ファイル整理      | 複数                                     | 使わなくなったManusの古いコンポーネント、未使用import等の削除       |
| 5.7 | App.tsx Provider整理  | `client/src/App.tsx`                     | ThemeProvider, TooltipProvider等の設定を最終調整                    |

---

## 8. ファイル単位の詳細作業リスト

### 8.1 変更するファイル

| ファイル                                     | アクション       | 詳細                                                                                    |
| -------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------- |
| `shared/types.ts`                            | **修正**         | Course, CurriculumItem, CurriculumIndex の拡張。Track, ViewState の追加                 |
| `shared/const.ts`                            | **修正**         | COURSES を curriculum-management-app版に更新。TRACKS 追加。getIconComponent 追加        |
| `client/src/index.css`                       | **修正**         | Noto Sans JP インポート追加、スクロールバー非表示CSS追加、フォントファミリー調整        |
| `client/src/pages/Home.tsx`                  | **大幅書き換え** | curriculum-management-app の App.tsx を基にした完全書き換え（AI部分除外）               |
| `client/src/components/SelectScreen.tsx`     | **大幅書き換え** | Track型タイムラインレイアウトへの完全書き換え                                           |
| `client/src/components/Sidebar.tsx`          | **大幅書き換え** | 進捗表示・完了マーク付きの完全書き換え                                                  |
| `client/src/components/MarkdownRenderer.tsx` | **大幅書き換え** | curriculum-management-app 版の完全版レンダラーに書き換え                                |
| `client/src/components/ViewerHeader.tsx`     | **大幅書き換え** | 完了ボタン・レビューリンク・ダークモード対応のヘッダーに書き換え                        |
| `client/src/components/Pagination.tsx`       | **大幅書き換え** | カード型Prev/Next + Finish対応                                                          |
| `client/src/lib/github.ts`                   | **大幅書き換え** | fetchCurriculum, fetchMarkdown, resolveImageUrl をcurriculum-management-app版に書き換え |
| `client/src/App.tsx`                         | **微修正**       | ThemeProvider設定、不要なimport整理                                                     |

### 8.2 新規作成するファイル

| ファイル                                         | 移植元                                                          | 詳細                                                      |
| ------------------------------------------------ | --------------------------------------------------------------- | --------------------------------------------------------- |
| `client/src/components/RoadmapModal.tsx`         | `curriculum-management-app/components/RoadmapModal.tsx`         | ロードマップ生成モーダル（そのまま移植、import パス調整） |
| `client/src/components/BufferSettingsModal.tsx`  | `curriculum-management-app/components/BufferSettingsModal.tsx`  | バッファ設定モーダル（そのまま移植）                      |
| `client/src/components/EstimationGuideModal.tsx` | `curriculum-management-app/components/EstimationGuideModal.tsx` | 工数見積もりガイドモーダル（そのまま移植）                |
| `client/src/components/StartGuideModal.tsx`      | `curriculum-management-app/components/StartGuideModal.tsx`      | 学習の進め方ガイドモーダル（そのまま移植）                |

### 8.3 移植しないファイル（AI関連）

| ファイル                                                           | 理由                    |
| ------------------------------------------------------------------ | ----------------------- |
| `curriculum-management-app/components/ChatPanel.tsx`               | AI機能（Google Gemini） |
| `curriculum-management-app/components/CourseConsultationModal.tsx` | AI機能（Google Gemini） |

### 8.4 削除候補ファイル（Phase 5で整理）

| ファイル                                | 理由                                      |
| --------------------------------------- | ----------------------------------------- |
| `client/src/components/ManusDialog.tsx` | Manus固有ダイアログ（不要であれば削除）   |
| `client/src/components/Map.tsx`         | Google Maps（プログラムアプリでは不使用） |
| `client/src/lib/markdown.ts`            | MarkdownRenderer書き換えにより不要        |

---

## 9. デザイン移植の詳細仕様

### 9.1 カラーパレット

curriculum-management-appで使用されているカラー体系：

```
// Primary Colors
Blue:    blue-600 (#2563eb) / dark: blue-400 (#60a5fa)
Indigo:  indigo-600 (#4f46e5) / dark: indigo-400 (#818cf8)
Green:   green-600 (#16a34a) / dark: green-400 (#4ade80)
Red:     red-500 (#ef4444) / dark: red-400 (#f87171)
Orange:  orange-500 (#f97316) / dark: orange-400 (#fb923c)
Purple:  purple-500 (#a855f7) / dark: purple-400 (#c084fc)

// Neutral Colors (gray scale)
Light Mode: gray-100 (#f3f4f6) → gray-900 (#111827)
Dark Mode:  gray-700 (#374151) → gray-100 (#f3f4f6)

// Background
Light: gray-100 (#f3f4f6)
Dark:  gray-900 (#111827)

// Card
Light: white
Dark:  gray-800 (#1f2937)

// Border
Light: gray-200 (#e5e7eb) / gray-300 (#d1d5db)
Dark:  gray-700 (#374151)
```

### 9.2 タイポグラフィ

```css
/* Font Stack */
font-family: 'Inter', 'Noto Sans JP', sans-serif;

/* Font Weights */
Regular:  400 (本文)
Medium:   500 (サブテキスト)
Semibold: 600 (小見出し)
Bold:     700 (見出し、ボタン)

/* Font Sizes */
text-[10px]   : ラベル、ステータス
text-xs       : 小さいテキスト、バッジ
text-sm       : 通常テキスト、ボタン
text-base     : 本文
text-lg       : セクション見出し
text-xl       : モーダルタイトル
text-2xl      : H2
text-3xl      : H1、ページタイトル
text-4xl      : ヒーロータイトル
```

### 9.3 コンポーネントデザインパターン

**ボタン（Primary）**:

```
bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl
shadow-md active:scale-95 transition-all
```

**ボタン（Secondary）**:

```
bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700
text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700
rounded-lg transition-colors
```

**カード**:

```
bg-white dark:bg-gray-800 rounded-2xl shadow-sm
border border-gray-200 dark:border-gray-700
hover:shadow-xl transition-all duration-300
```

**モーダル**:

```
fixed inset-0 z-50 flex items-center justify-center
p-4 bg-black/60 backdrop-blur-sm
// 内部: rounded-2xl shadow-2xl max-h-[95vh]
```

**入力フィールド**:

```
bg-transparent border-b border-dashed border-gray-300 dark:border-gray-600
focus:border-indigo-500 outline-none text-sm font-bold
```

### 9.4 アニメーション

```
// トランジション
transition-colors         : 色の変更
transition-all duration-300: カード等の全体変化
active:scale-95           : ボタンクリック

// ローディング
animate-spin              : スピナー
animate-pulse             : スケルトン

// モーダル
animate-in fade-in duration-200: フェードイン（カスタムCSS対応が必要）
```

---

## 10. テスト計画

### 10.1 Phase毎の検証項目

| Phase   | 検証項目                                                      |
| ------- | ------------------------------------------------------------- |
| Phase 1 | TypeScriptコンパイルエラーなし。`pnpm check` パス             |
| Phase 2 | 全画面のビジュアル確認（Light/Dark）。レスポンシブ確認        |
| Phase 3 | 各モーダルの開閉。CSV DL動作。バッファ計算の正確性            |
| Phase 4 | 進捗保存・復元。内部リンク遷移。ロードマップ連携              |
| Phase 5 | E2E全機能フロー。エッジケース（空データ、ネットワークエラー） |

### 10.2 詳細テストケース

#### コース選択

- [ ] 全トラック（Android/Java/QA）が表示される
- [ ] 各トラック内のコースステップが表示される
- [ ] Disabledコース（打鍵テスター）が非活性表示される
- [ ] コースカードをクリックすると学習画面へ遷移する
- [ ] 進捗ありのコースに完了数/総数が表示される
- [ ] 全完了コースにCheckCircleが表示される
- [ ] ダークモードトグルが動作する

#### プログラム表示

- [ ] GitHubからindex.jsonが正常に取得される
- [ ] 各Markdown要素が正しくレンダリングされる（H1-H4, リスト, コードブロック, テーブル, 画像, リンク）
- [ ] 画像クリックでズームプレビューが開く
- [ ] YouTube URLがサムネイル付きリンクで表示される
- [ ] コードブロックのCopyボタンが動作する
- [ ] 内部リンクをクリックすると対応する項目へ遷移する
- [ ] Markdownコピーボタンが動作する

#### ナビゲーション

- [ ] サイドバーの展開/折りたたみが動作する
- [ ] 完了項目にCheckCircleが表示される
- [ ] Overall Progress %が正しい
- [ ] Previous/Nextが正しく動作する
- [ ] 最後の項目でFinish表示になる
- [ ] ← → キーでナビゲーションできる
- [ ] Cmd+Bでサイドバーがトグルされる
- [ ] モバイルでハンバーガーメニューが動作する

#### 進捗管理

- [ ] 完了ボタンクリックで項目が完了マークされる
- [ ] 再度クリックで未完了に戻る
- [ ] ブラウザリロードで進捗が維持される
- [ ] コース再選択時に最初の未完了項目が選択される

#### ロードマップ

- [ ] 開始日が変更できる
- [ ] 学習時間スライダーが動作する
- [ ] 各項目の時間が個別編集できる
- [ ] 累積時間と目標完了日が自動計算される
- [ ] CSVダウンロードが動作する
- [ ] バッファ設定が一括適用される
- [ ] リセットが動作する
- [ ] 複数コースのマージロードマップが動作する

#### ガイド

- [ ] StartGuideModalが開閉する
- [ ] 画像が表示される（エラー時にリトライボタン）
- [ ] EstimationGuideModalが開閉する
- [ ] BufferSettingsModalが開閉する

---

## 11. リスクと対策

### 11.1 技術的リスク

| リスク                         | 影響度 | 対策                                                                                                      |
| ------------------------------ | ------ | --------------------------------------------------------------------------------------------------------- |
| **Tailwind v3→v4 互換性**      | 高     | v3のクラスの大部分はv4でも動作する。animate-in等のカスタムクラスはCSS keyframeで個別対応                  |
| **shadcn/uiとカスタムCSS競合** | 中     | curriculum-management-appは自前CSS。shadcn/uiコンポーネントと混在可能だが、グローバルスタイルの競合に注意 |
| **Lucide React バージョン差**  | 低     | 0.453.0 → 0.562.0のアイコン名変更は少数。必要に応じてManusのバージョンを更新                              |
| **TypeScript strict mode**     | 中     | curriculum-management-appの型はManusのstrict設定で追加のtype guardが必要な可能性                          |

### 11.2 機能的リスク

| リスク                    | 影響度 | 対策                                                                                              |
| ------------------------- | ------ | ------------------------------------------------------------------------------------------------- |
| **GitHub API Rate Limit** | 中     | SelectScreenで全コースのitem数を事前fetchする処理はRate Limit (60/h) に注意。キャッシュ戦略を検討 |
| **LocalStorage容量**      | 低     | 進捗データは軽量（JSON形式のID配列）で問題なし                                                    |
| **CSV文字化け**           | 低     | UTF-8 BOM付きで出力済み。Excel互換性確認済み                                                      |

### 11.3 スケジュールリスク

| リスク                       | 影響度 | 対策                                                          |
| ---------------------------- | ------ | ------------------------------------------------------------- |
| **MarkdownRendererの複雑さ** | 高     | 最大のコンポーネント（667行）。段階的に移植し、要素ごとに検証 |
| **SelectScreenの複雑さ**     | 高     | Track管理、進捗表示、モーダル連携が複雑。Phase 2と4に分割     |
| **デザイン再現の精度**       | 中     | Tailwind v4環境でv3デザインを再現する微調整が発生する可能性   |

---

## 付録A: ファイルサイズ参考（移植元）

| ファイル                    | 行数  | 複雑度                        |
| --------------------------- | ----- | ----------------------------- |
| App.tsx                     | 399行 | 高（全状態管理）              |
| SelectScreen.tsx            | 472行 | 高（Track + モーダル連携）    |
| MarkdownRenderer.tsx        | 667行 | 最高（全Markdown要素対応）    |
| RoadmapModal.tsx            | 457行 | 高（計算ロジック + テーブル） |
| ChatPanel.tsx               | 234行 | **除外**                      |
| CourseConsultationModal.tsx | 280行 | **除外**                      |
| Sidebar.tsx                 | 163行 | 中                            |
| StartGuideModal.tsx         | 174行 | 低                            |
| BufferSettingsModal.tsx     | 111行 | 低                            |
| EstimationGuideModal.tsx    | 121行 | 低                            |
| githubService.ts            | 79行  | 低                            |
| constants.ts                | 86行  | 低                            |
| types.ts                    | 54行  | 低                            |

**移植対象合計**: 約2,783行（AI関連514行を除外）

---

## 付録B: 移行チェックリスト（進捗管理用）

### Phase 1: 基盤整備

- [ ] `shared/types.ts` 拡張完了
- [ ] `shared/const.ts` 更新完了（COURSES, TRACKS, getIconComponent）
- [ ] `client/src/lib/github.ts` 書き換え完了
- [ ] `client/src/index.css` フォント・CSS追加完了
- [ ] TypeScriptコンパイル確認

### Phase 2: コアUI書き換え

- [ ] `Home.tsx` 書き換え完了
- [ ] `SelectScreen.tsx` 書き換え完了
- [ ] `Sidebar.tsx` 書き換え完了
- [ ] `MarkdownRenderer.tsx` 書き換え完了
- [ ] `ViewerHeader.tsx` 書き換え完了（またはインライン化）
- [ ] `Pagination.tsx` 書き換え完了（またはインライン化）
- [ ] ビジュアル確認（Light/Dark）

### Phase 3: 新機能追加

- [ ] `RoadmapModal.tsx` 作成完了
- [ ] `BufferSettingsModal.tsx` 作成完了
- [ ] `EstimationGuideModal.tsx` 作成完了
- [ ] `StartGuideModal.tsx` 作成完了
- [ ] 各モーダル動作確認

### Phase 4: 状態管理・進捗統合

- [ ] 進捗管理（LocalStorage）動作確認
- [ ] 未完了項目自動選択 動作確認
- [ ] 内部リンクナビゲーション 動作確認
- [ ] SelectScreen進捗表示 動作確認
- [ ] ロードマップ連携（マルチコースマージ）動作確認

### Phase 5: UX仕上げ

- [ ] ダークモード全画面確認
- [ ] レスポンシブ全画面確認
- [ ] エッジケース対応
- [ ] 不要ファイル削除
- [ ] 最終ビルド・デプロイ確認
