import React, { useState } from "react";
import { X, ShieldPlus, Calculator, AlertTriangle } from "lucide-react";

interface BufferSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (multiplier: number) => void;
}

export const BufferSettingsModal: React.FC<BufferSettingsModalProps> = ({
  isOpen,
  onClose,
  onApply,
}) => {
  const [multiplier, setMultiplier] = useState<number>(1.5);

  if (!isOpen) return null;

  const PRESETS = [
    { value: 1.2, label: "1.2倍", desc: "経験者・復習向け" },
    { value: 1.5, label: "1.5倍", desc: "推奨設定" },
    { value: 2.0, label: "2.0倍", desc: "初学者・じっくり" },
  ];

  const handleApply = () => {
    onApply(multiplier);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-gray-900 w-full max-w-md rounded-2xl shadow-xl overflow-hidden border border-gray-200 dark:border-gray-700 flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between bg-white dark:bg-gray-900">
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
            <ShieldPlus size={24} />
            <h2 className="text-lg font-bold text-gray-800 dark:text-gray-100">
              バッファを一括設定
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-xl border border-orange-100 dark:border-orange-800 flex gap-3">
            <AlertTriangle
              className="text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5"
              size={20}
            />
            <p className="text-sm text-orange-800 dark:text-orange-300 font-medium">
              目安時間を元に工数を再計算します。
              <br />
              <span className="text-xs opacity-80 font-normal">
                ※個別に手動入力した値は上書きされます。
              </span>
            </p>
          </div>

          <div className="space-y-3">
            <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              プリセットから選択
            </label>
            <div className="grid grid-cols-3 gap-3">
              {PRESETS.map(preset => (
                <button
                  key={preset.value}
                  onClick={() => setMultiplier(preset.value)}
                  className={`
                                flex flex-col items-center justify-center p-3 rounded-xl border transition-all
                                ${
                                  multiplier === preset.value
                                    ? "bg-indigo-50 dark:bg-indigo-900/30 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500"
                                    : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-indigo-300 dark:hover:border-indigo-700"
                                }
                            `}
                >
                  <span className="font-bold text-lg">{preset.label}</span>
                  <span className="text-[10px] opacity-70">{preset.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <Calculator size={14} />
              手動で倍率を指定
            </label>
            <div className="flex items-center gap-4 bg-gray-50 dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <input
                type="range"
                min="1.0"
                max="3.0"
                step="0.1"
                value={multiplier}
                onChange={e => setMultiplier(parseFloat(e.target.value))}
                className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
              <div className="w-20 text-right font-mono font-bold text-2xl text-gray-800 dark:text-gray-100">
                x{multiplier.toFixed(1)}
              </div>
            </div>
          </div>

          <button
            onClick={handleApply}
            className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
          >
            <ShieldPlus size={20} />
            バッファを適用する
          </button>
        </div>
      </div>
    </div>
  );
};
