import React from 'react';
import { X, ShieldAlert } from 'lucide-react';
import { BCS_GUIDE } from '../core/nutrition/engine';

interface BcsGuideModalProps {
  open: boolean;
  currentScore?: number;
  onSelect?: (score: number) => void;
  onClose: () => void;
}

export const BcsGuideModal: React.FC<BcsGuideModalProps> = ({
  open,
  currentScore,
  onSelect,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-transparent bg-white shadow-2xl dark:border-[#322C27] dark:bg-[#1E1B18]">
        <div className="flex items-center justify-between border-b border-[#EFECE6] px-5 py-4 dark:border-[#2E2924]">
          <div>
            <h3 className="text-lg font-bold text-[#2C241E] dark:text-[#F3EDE6]">
              WSAVA 猫咪 9 分制体况评分（BCS）指引
            </h3>
            <p className="text-xs text-[#7D6E63] dark:text-[#A3968B]">
              4–5 分为理想健康体况；每高于 5 分约代表超重 10%–15%
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7D6E63] hover:bg-[#F5F1EB] dark:text-[#A3968B] dark:hover:bg-[#2B2622]"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5 overflow-y-auto p-5">
          {BCS_GUIDE.map((item) => {
            const isSelected = currentScore === item.score;
            const badgeColor =
              item.score <= 3
                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                : item.score <= 5
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : item.score <= 7
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300';

            return (
              <div
                key={item.score}
                onClick={() => {
                  if (onSelect) {
                    onSelect(item.score);
                    onClose();
                  }
                }}
                className={`flex items-start gap-3 rounded-xl border p-3 transition ${
                  onSelect ? 'cursor-pointer hover:border-[#D97736]' : ''
                } ${
                  isSelected
                    ? 'border-[#D97736] bg-[#FFF8F2] ring-1 ring-[#D97736] dark:bg-[#2E2219]'
                    : 'border-[#EFECE6] bg-[#FCFBF9] dark:border-[#302A25] dark:bg-[#24201C]'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold tabular-nums ${badgeColor}`}
                >
                  {item.score}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                      {item.title}
                    </span>
                    {item.score === 5 && (
                      <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-medium text-white">
                        推荐标准
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#6E6055] dark:text-[#ADA095]">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}

          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <p className="font-semibold">减重安全红线（防急性脂肪肝）</p>
              <p className="mt-0.5 leading-relaxed text-rose-800 dark:text-rose-200/90">
                超重猫（BCS ≥ 6）必须按估算理想体重计算 RER 并配合 0.8×RER
                温和减重，每周减重速率严格控制在当前体重的{' '}
                <strong>0.5%–1.5%</strong>，切忌突然大幅断粮或饿猫。
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
