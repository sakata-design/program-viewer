import type { CurriculumIndex } from "@shared/types";

type EmbeddedCurriculumContent = {
  curriculum: CurriculumIndex;
  markdownByPath: Record<string, string>;
};

const TEST_BASICS_CURRICULUM: EmbeddedCurriculumContent = {
  curriculum: {
    curriculumId: "test-basics",
    title: "テスト基礎",
    description:
      "全員向けの品質基礎として、テストの役割、確認観点、バグ報告の基本を学びます。",
    chapters: [
      {
        id: "test-basics-intro",
        title: "Unit 1: テストの役割を知る",
        items: [
          {
            id: "what-is-testing",
            title: "テストは何のために行うのか",
            path: "embedded/test-basics/what-is-testing.md",
            estimatedMinutes: 20,
            hasAssignment: false,
          },
        ],
      },
      {
        id: "test-basics-viewpoints",
        title: "Unit 2: 確認観点を持つ",
        items: [
          {
            id: "testing-viewpoints",
            title: "正常系・異常系・境界値で考える",
            path: "embedded/test-basics/testing-viewpoints.md",
            estimatedMinutes: 25,
            hasAssignment: false,
          },
        ],
      },
      {
        id: "test-basics-reporting",
        title: "Unit 3: 問題を伝える",
        items: [
          {
            id: "bug-report-basics",
            title: "再現できるバグ報告の書き方",
            path: "embedded/test-basics/bug-report-basics.md",
            estimatedMinutes: 25,
            hasAssignment: false,
          },
        ],
      },
    ],
  },
  markdownByPath: {
    "embedded/test-basics/what-is-testing.md": `# テストは何のために行うのか

ソフトウェアテストは、動くことを確認する作業ではなく、安心して使える状態に近づけるための確認です。

## この章で押さえること

- テストは「バグを見つけること」だけが目的ではない
- 期待した動きと実際の動きを比較する
- 学習中でも「自分で確認して説明できる」状態を作る

## 最低限の観点

1. 想定どおり動くか
2. 想定外の操作で壊れないか
3. 他の人に説明できる形で結果を残せるか

---

## 完了記録

この章には提出課題はありません。
学習が完了したら、進捗ダッシュボードで **完了日** を記録してください。
`,
    "embedded/test-basics/testing-viewpoints.md": `# 正常系・異常系・境界値で考える

テストで迷ったら、まずは確認観点を3つに分けます。

## 正常系

期待した入力や操作で、期待した結果になるかを確認します。

## 異常系

空入力、誤入力、順序違いなど、想定外の使い方でも大きく壊れないかを確認します。

## 境界値

0件、1件、最大件数、最小文字数など、境目で挙動が崩れやすい箇所を確認します。

## 学習時の使い方

- 実装したら正常系を先に確認する
- 次に異常系を2〜3個だけ選ぶ
- 最後に境界値を1つ以上見る

---

## 完了記録

この章には提出課題はありません。
学習が完了したら、進捗ダッシュボードで **完了日** を記録してください。
`,
    "embedded/test-basics/bug-report-basics.md": `# 再現できるバグ報告の書き方

良いバグ報告は、読んだ人が同じ現象を再現できることが条件です。

## 書くべき要素

1. 何をしたか
2. 何が起きたか
3. 本来どうあるべきか
4. 再現手順
5. 環境情報

## 短いテンプレート

- 事象: 保存ボタンを押しても完了メッセージが出ない
- 手順: 入力 → 保存ボタン押下
- 期待結果: 保存成功メッセージが表示される
- 実際の結果: 画面が変わらず保存されない

## ポイント

- 感想ではなく事実を書く
- 「たまに」ではなく、再現条件を書く
- スクリーンショットだけに頼らず文章でも残す

---

## 完了記録

この章には提出課題はありません。
学習が完了したら、進捗ダッシュボードで **完了日** を記録してください。
`,
  },
};

const EMBEDDED_CURRICULUMS: Record<string, EmbeddedCurriculumContent> = {
  test: TEST_BASICS_CURRICULUM,
};

export const getEmbeddedCurriculum = (
  courseId: string
): CurriculumIndex | null => {
  return EMBEDDED_CURRICULUMS[courseId]?.curriculum || null;
};

export const getEmbeddedMarkdown = (
  courseId: string,
  path: string
): string | null => {
  return EMBEDDED_CURRICULUMS[courseId]?.markdownByPath[path] || null;
};
