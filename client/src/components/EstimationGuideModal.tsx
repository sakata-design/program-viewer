import React from "react";
import { X, Clock, ShieldAlert, Compass, Target, Info } from "lucide-react";

interface EstimationGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EstimationGuideModal: React.FC<EstimationGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-gray-900 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200 dark:border-gray-700 max-h-[90vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between bg-white dark:bg-gray-900 z-10 sticky top-0">
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
            <Target size={24} />
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100">
              工数見積もりの極意
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-8 bg-gray-50/50 dark:bg-gray-900/50">
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 p-4 rounded-xl flex gap-4">
            <Info className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-1" />
            <div>
              <h3 className="font-bold text-blue-800 dark:text-blue-300 text-lg mb-1">
                見積もりは「約束」ではない、「予測」である
              </h3>
              <p className="text-blue-700 dark:text-blue-400 text-sm leading-relaxed">
                プロのエンジニアでも正確な見積もりは困難です。学習においては「予定通りに進まないこと」が前提です。
                <br />
                だからこそ、
                <span className="font-bold underline">
                  バッファ（予備時間）
                </span>
                を含めた計画が重要になります。
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
              <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center text-orange-600 dark:text-orange-400 mb-4">
                <ShieldAlert size={24} />
              </div>
              <h3 className="font-bold text-gray-800 dark:text-gray-100 text-lg mb-3">
                なぜバッファが必要なのか？
              </h3>
              <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
                <li className="flex gap-2">
                  <span className="text-orange-500 font-bold">&#8226;</span>
                  <span>予期せぬエラーや環境構築トラブルは必ず起きる</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-orange-500 font-bold">&#8226;</span>
                  <span>
                    理解できない概念につまずき、調べる時間が必要になる
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="text-orange-500 font-bold">&#8226;</span>
                  <span>体調不良や急用で学習できない日がある</span>
                </li>
              </ul>
              <div className="mt-4 p-3 bg-orange-50 dark:bg-orange-900/10 rounded-lg border border-orange-100 dark:border-orange-800 text-sm text-orange-800 dark:text-orange-300 font-bold text-center">
                推奨：見積もりの1.5倍〜2.0倍
                <br />
                <span className="text-xs font-normal">
                  （60分の課題なら90〜120分確保する）
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
              <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center text-purple-600 dark:text-purple-400 mb-4">
                <Compass size={24} />
              </div>
              <h3 className="font-bold text-gray-800 dark:text-gray-100 text-lg mb-3">
                未知の問題の工数の決め方
              </h3>
              <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
                <li className="flex gap-2">
                  <span className="text-purple-500 font-bold">1.</span>
                  <span>まずは「調査時間」だけを見積もる（例: 30分）</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-purple-500 font-bold">2.</span>
                  <span>タスクを分解する（環境構築、実装、テスト...）</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-purple-500 font-bold">3.</span>
                  <span>類似のタスクにかかった時間を参考にする</span>
                </li>
              </ul>
              <div className="mt-4 p-3 bg-purple-50 dark:bg-purple-900/10 rounded-lg border border-purple-100 dark:border-purple-800 text-sm text-purple-800 dark:text-purple-300 font-bold text-center">
                ルール：15分悩んで進まなければ質問
                <br />
                <span className="text-xs font-normal">
                  （ハマり時間を無限に増やさない）
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="font-bold text-gray-800 dark:text-gray-100 text-lg mb-3 flex items-center gap-2">
              <Clock size={20} className="text-gray-500" />
              このロードマップの使い方
            </h3>
            <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed mb-4">
              提示されている「目安時間」は、スムーズに進んだ場合の最短時間です。
              <br />
              実際の計画では、自分の理解度や過去のペースに合わせて
              <span className="font-bold text-indigo-600 dark:text-indigo-400">
                時間を上乗せ（バッファ積み）
              </span>
              して設定してください。
              <br />
              早く終わればそれは「貯金」になりますが、遅れると「借金」になりモチベーションを圧迫します。
            </p>
            <button
              onClick={onClose}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-colors shadow-md"
            >
              理解しました
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
