import React, { useEffect, useState } from 'react';
import { Calendar, Check, Scale, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { calculateDailyFeeding } from '../core/nutrition/engine';
import { getTodayISO } from '../core/nutrition/age';

interface QuickWeighModalProps {
  open: boolean;
  onClose: () => void;
}

export const QuickWeighModal: React.FC<QuickWeighModalProps> = ({
  open,
  onClose,
}) => {
  const {
    cats,
    getLatestWeightForCat,
    getPlanForCat,
    getFoodById,
    addOrUpdateWeightRecord,
    showToast,
  } = useApp();

  const [dateISO, setDateISO] = useState(getTodayISO());
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDateISO(getTodayISO());
    const initW: Record<string, string> = {};
    const initN: Record<string, string> = {};
    for (const cat of cats) {
      const latest = getLatestWeightForCat(cat.id);
      initW[cat.id] = latest ? String(latest.weightKg) : '';
      initN[cat.id] = '';
    }
    setWeights(initW);
    setNotes(initN);
  }, [open, cats, getLatestWeightForCat]);

  if (!open) return null;

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    let savedCount = 0;
    try {
      for (const cat of cats) {
        const val = parseFloat(weights[cat.id]);
        if (Number.isFinite(val) && val > 0.1 && val < 30) {
          await addOrUpdateWeightRecord({
            catId: cat.id,
            recordedDate: dateISO,
            weightKg: Math.round(val * 100) / 100,
            notes: notes[cat.id]?.trim() || '',
          });
          savedCount++;
        }
      }
      if (savedCount > 0) {
        showToast(`已保存 ${savedCount} 只猫咪的称重记录（${dateISO}）`);
        onClose();
      } else {
        showToast('请输入有效的体重数值（kg）');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSaveAll}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-transparent bg-white shadow-2xl dark:border-[#322C27] dark:bg-[#1E1B18]"
      >
        <div className="flex items-center justify-between border-b border-[#EFECE6] px-5 py-4 dark:border-[#2E2924]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF0E4] text-[#D97736] dark:bg-[#312319] dark:text-[#F09A58]">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                一键批量称重录入
              </h3>
              <p className="text-xs text-[#7D6E63] dark:text-[#A3968B]">
                输入当前体重后实时预览新克重与喂食器份数，留空将跳过
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7D6E63] hover:bg-[#F5F1EB] dark:text-[#A3968B] dark:hover:bg-[#2B2622]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-4 py-2.5 dark:bg-[#26221E]">
            <label className="flex items-center gap-2 text-sm font-medium text-[#52463D] dark:text-[#DFD5CA]">
              <Calendar className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
              称重日期
            </label>
            <input
              type="date"
              value={dateISO}
              onChange={(e) => setDateISO(e.target.value)}
              className="rounded-lg border border-[#E5DDD3] bg-white px-3 py-1.5 text-sm font-medium text-[#2C241E] focus:border-[#D97736] focus:outline-none dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
              required
            />
          </div>

          {cats.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#8C7B6E] dark:text-[#9E9287]">
              还没有添加猫咪档案，请先前往“猫咪档案”添加。
            </p>
          ) : (
            <div className="space-y-3">
              {cats.map((cat) => {
                const plan = getPlanForCat(cat.id);
                const primaryFood = getFoodById(plan?.primaryFoodId);
                const secondaryFood = plan?.secondaryFoodId
                  ? getFoodById(plan.secondaryFoodId)
                  : undefined;
                const latest = getLatestWeightForCat(cat.id);
                const wNum = parseFloat(weights[cat.id]);
                const preview =
                  Number.isFinite(wNum) && wNum > 0.1 && primaryFood && plan
                    ? calculateDailyFeeding({
                        cat,
                        currentWeightKg: wNum,
                        primaryFood,
                        secondaryFood,
                        plan,
                        dateISO,
                      })
                    : null;

                return (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3.5 dark:border-[#302A25] dark:bg-[#24201C]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white shadow-xs"
                          style={{ backgroundColor: cat.avatarColor }}
                        >
                          {cat.name.slice(0, 1)}
                        </span>
                        <div>
                          <div className="font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                            {cat.name}
                          </div>
                          <div className="text-xs text-[#8C7B6E] dark:text-[#9E9287]">
                            上次：
                            {latest
                              ? `${latest.weightKg} kg (${latest.recordedDate})`
                              : '暂无记录'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0.1"
                          max="25"
                          placeholder="体重"
                          value={weights[cat.id] ?? ''}
                          onChange={(e) =>
                            setWeights((prev) => ({
                              ...prev,
                              [cat.id]: e.target.value,
                            }))
                          }
                          className="w-24 rounded-lg border border-[#DDD4C8] bg-white px-3 py-1.5 text-right text-base font-bold tabular-nums text-[#2C241E] focus:border-[#D97736] focus:outline-none dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                        />
                        <span className="text-sm font-medium text-[#7D6E63] dark:text-[#A3968B]">
                          kg
                        </span>
                      </div>
                    </div>

                    {preview && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FFF8F2] px-3 py-2 text-xs dark:bg-[#2D221A]">
                        <span className="text-[#6E6055] dark:text-[#C5B8AC]">
                          {preview.stageLabel} ·{' '}
                          <strong className="text-[#B85A1F] dark:text-[#F09A58]">
                            {preview.primaryFoodGrams} g/天
                          </strong>
                        </span>
                        {preview.feederPlan ? (
                          <span className="rounded-md bg-[#D97736]/12 px-2 py-0.5 font-semibold text-[#B85A1F] tabular-nums dark:bg-[#E88846]/20 dark:text-[#F7B17B]">
                            喂食器 {preview.feederPlan.recommendedPortions} 份 (
                            {preview.feederPlan.actualGrams}g) · [
                            {preview.feederPlan.mealDistribution.join('+')}]
                          </span>
                        ) : (
                          <span className="text-[#7D6E63] tabular-nums dark:text-[#A3968B]">
                            约 {preview.gramsPerMeal} g/餐
                          </span>
                        )}
                      </div>
                    )}

                    <input
                      type="text"
                      placeholder="可选备注（如：空腹称重、换粮第3天）"
                      value={notes[cat.id] ?? ''}
                      onChange={(e) =>
                        setNotes((prev) => ({
                          ...prev,
                          [cat.id]: e.target.value,
                        }))
                      }
                      className="mt-2 w-full rounded-lg border border-transparent bg-white/80 px-2.5 py-1 text-xs text-[#52463D] placeholder:text-[#B3A599] focus:border-[#E5DDD3] focus:outline-none dark:bg-[#181512] dark:text-[#DFD5CA] dark:placeholder:text-[#73675E] dark:focus:border-[#3D352E]"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#EFECE6] bg-[#FAF8F5] px-5 py-3.5 dark:border-[#2E2924] dark:bg-[#191613]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-[#6E6055] hover:bg-[#EFECE6] dark:text-[#ADA095] dark:hover:bg-[#2B2622]"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={saving || cats.length === 0}
            className="flex items-center gap-1.5 rounded-xl bg-[#D97736] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#C26528] disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {saving ? '保存中...' : '保存称重并更新曲线'}
          </button>
        </div>
      </form>
    </div>
  );
};
