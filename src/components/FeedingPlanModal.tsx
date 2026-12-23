import React, { useEffect, useState } from 'react';
import { Bot, Save, Utensils, X } from 'lucide-react';
import { createId, useApp } from '../context/AppContext';
import {
  calculateDailyFeeding,
  generateFoodTransitionPlan,
} from '../core/nutrition/engine';
import type { CatProfile, FeedingMode, FeedingPlan } from '../types/models';

interface FeedingPlanModalProps {
  open: boolean;
  cat: CatProfile | null;
  onClose: () => void;
}

export const FeedingPlanModal: React.FC<FeedingPlanModalProps> = ({
  open,
  cat,
  onClose,
}) => {
  const {
    foods,
    getPlanForCat,
    getLatestWeightForCat,
    saveFeedingPlan,
  } = useApp();

  const [mode, setMode] = useState<FeedingMode>('pure_dry');
  const [primaryFoodId, setPrimaryFoodId] = useState('');
  const [secondaryFoodId, setSecondaryFoodId] = useState('');
  const [secondaryFixedGrams, setSecondaryFixedGrams] = useState('85');
  const [dualRatioPct, setDualRatioPct] = useState('25');
  const [enableTreatDeduction, setEnableTreatDeduction] = useState(false);
  const [treatCaloriePct, setTreatCaloriePct] = useState('10');
  const [enableAutoFeeder, setEnableAutoFeeder] = useState(true);
  const [feederPortionGrams, setFeederPortionGrams] = useState('10');
  const [mealsPerDay, setMealsPerDay] = useState('3');
  const [showTransition, setShowTransition] = useState(false);

  useEffect(() => {
    if (!open || !cat) return;
    const existing = getPlanForCat(cat.id);
    if (existing) {
      setMode(existing.mode);
      setPrimaryFoodId(existing.primaryFoodId || foods[0]?.id || '');
      setSecondaryFoodId(
        existing.secondaryFoodId || foods[1]?.id || foods[0]?.id || ''
      );
      setSecondaryFixedGrams(String(existing.secondaryFixedGrams || 85));
      setDualRatioPct(String(existing.dualFoodSecondaryRatioPct || 25));
      setEnableTreatDeduction(existing.enableTreatDeduction);
      setTreatCaloriePct(String(existing.treatCaloriePct || 10));
      setEnableAutoFeeder(existing.enableAutoFeeder);
      setFeederPortionGrams(String(existing.feederPortionGrams || 10));
      setMealsPerDay(String(existing.mealsPerDay || 3));
    } else {
      setMode('pure_dry');
      setPrimaryFoodId(foods[0]?.id || '');
      setSecondaryFoodId(foods[1]?.id || foods[0]?.id || '');
      setSecondaryFixedGrams('85');
      setDualRatioPct('25');
      setEnableTreatDeduction(false);
      setTreatCaloriePct('10');
      setEnableAutoFeeder(true);
      setFeederPortionGrams('10');
      setMealsPerDay('3');
    }
    setShowTransition(false);
  }, [open, cat, foods, getPlanForCat]);

  if (!open || !cat) return null;

  const primaryFood = foods.find((f) => f.id === primaryFoodId) ?? foods[0];
  const secondaryFood = foods.find((f) => f.id === secondaryFoodId);
  const latestWeight = getLatestWeightForCat(cat.id)?.weightKg ?? 3.5;

  const draftPlan: FeedingPlan = {
    id: getPlanForCat(cat.id)?.id ?? createId('plan'),
    catId: cat.id,
    mode,
    primaryFoodId: primaryFood?.id ?? '',
    secondaryFoodId:
      mode === 'mixed_wet' || mode === 'dual_food' ? secondaryFoodId : undefined,
    secondaryFixedGrams: parseFloat(secondaryFixedGrams) || 0,
    dualFoodSecondaryRatioPct: parseFloat(dualRatioPct) || 0,
    enableTreatDeduction,
    treatCaloriePct: enableTreatDeduction ? parseFloat(treatCaloriePct) || 0 : 0,
    enableAutoFeeder,
    feederPortionGrams: Math.max(1, parseFloat(feederPortionGrams) || 10),
    mealsPerDay: Math.max(1, Math.min(8, parseInt(mealsPerDay, 10) || 3)),
    updatedAt: new Date().toISOString(),
  };

  const preview = primaryFood
    ? calculateDailyFeeding({
        cat,
        currentWeightKg: latestWeight,
        primaryFood,
        secondaryFood,
        plan: draftPlan,
      })
    : null;

  const transitionRows =
    mode === 'dual_food' && primaryFood && secondaryFood && preview
      ? generateFoodTransitionPlan(
          preview.derKj - preview.treatReservedKj,
          primaryFood.meKjPer100g,
          secondaryFood.meKjPer100g
        )
      : [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveFeedingPlan(draftPlan);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSave}
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-transparent bg-white shadow-2xl dark:border-[#322C27] dark:bg-[#1E1B18]"
      >
        <div className="flex items-center justify-between border-b border-[#EFECE6] px-5 py-4 dark:border-[#2E2924]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF0E4] text-[#D97736] dark:bg-[#312319] dark:text-[#F09A58]">
              <Utensils className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                喂养方案配置 · {cat.name}
              </h3>
              <p className="text-xs text-[#7D6E63] dark:text-[#A3968B]">
                支持纯干粮、自动喂食器、干湿混喂、双粮换粮与零食扣减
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
          {/* 喂养模式选择 */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#52463D] dark:text-[#CFC3B8]">
              喂养方式
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  ['pure_dry', '纯干粮'],
                  ['mixed_wet', '干湿混喂'],
                  ['dual_food', '双粮/换粮'],
                  ['single_other', '纯湿/冻干'],
                ] as const
              ).map(([m, label]) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setMode(m)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    mode === m
                      ? 'border-[#D97736] bg-[#FFF5EC] text-[#B85A1F] dark:border-[#E88846] dark:bg-[#312319] dark:text-[#F09A58]'
                      : 'border-[#E5DDD3] text-[#6E6055] hover:bg-[#FAF7F2] dark:border-[#3D352E] dark:text-[#ADA095] dark:hover:bg-[#26221E]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* 主粮选择 */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#52463D] dark:text-[#CFC3B8]">
              主粮（代谢能）
            </label>
            <select
              value={primaryFoodId}
              onChange={(e) => setPrimaryFoodId(e.target.value)}
              className="w-full rounded-xl border border-[#E5DDD3] bg-white px-3 py-2 text-sm text-[#2C241E] focus:border-[#D97736] focus:outline-none dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
            >
              {foods.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.brand ? `${f.brand} · ` : ''}
                  {f.name}（{f.meKjPer100g} kJ/100g）
                </option>
              ))}
            </select>
          </div>

          {/* 干湿混喂扩展 */}
          {mode === 'mixed_wet' && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3.5 dark:border-[#302A25] dark:bg-[#24201C] sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                  搭配湿粮 / 主食罐 / 冻干
                </label>
                <select
                  value={secondaryFoodId}
                  onChange={(e) => setSecondaryFoodId(e.target.value)}
                  className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                >
                  {foods.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}（{f.meKjPer100g} kJ/100g）
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                  每日固定喂食克重（g）
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  step={5}
                  value={secondaryFixedGrams}
                  onChange={(e) => setSecondaryFixedGrams(e.target.value)}
                  className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs tabular-nums dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                />
              </div>
            </div>
          )}

          {/* 双粮/换粮扩展 */}
          {mode === 'dual_food' && (
            <div className="space-y-3 rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3.5 dark:border-[#302A25] dark:bg-[#24201C]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    新粮 / 第二款粮
                  </label>
                  <select
                    value={secondaryFoodId}
                    onChange={(e) => setSecondaryFoodId(e.target.value)}
                    className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                  >
                    {foods.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}（{f.meKjPer100g} kJ/100g）
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    新粮占比：{dualRatioPct}%（旧粮 {100 - Number(dualRatioPct)}%）
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={dualRatioPct}
                    onChange={(e) => setDualRatioPct(e.target.value)}
                    className="w-full accent-[#D97736]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTransition((v) => !v)}
                className="text-xs font-semibold text-[#D97736] hover:underline dark:text-[#F09A58]"
              >
                {showTransition
                  ? '收起 7 日渐进换粮表 ▲'
                  : '查看 7 日科学换粮过渡表 ▼'}
              </button>

              {showTransition && transitionRows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-[#EFECE6] bg-white dark:border-[#322C27] dark:bg-[#171411]">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="bg-[#FAF7F2] text-[#7D6E63] dark:bg-[#24201C] dark:text-[#A3968B]">
                      <tr>
                        <th className="px-2.5 py-1.5">天数</th>
                        <th className="px-2.5 py-1.5">旧:新比例</th>
                        <th className="px-2.5 py-1.5">旧粮(g)</th>
                        <th className="px-2.5 py-1.5">新粮(g)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3EFE9] dark:divide-[#2A2521]">
                      {transitionRows.map((row) => (
                        <tr key={row.day}>
                          <td className="px-2.5 py-1.5 font-medium">
                            第 {row.day} 天
                          </td>
                          <td className="px-2.5 py-1.5 text-[#7D6E63] dark:text-[#A3968B]">
                            {row.oldPct}% : {row.newPct}%
                          </td>
                          <td className="px-2.5 py-1.5">{row.oldGrams}</td>
                          <td className="px-2.5 py-1.5 font-semibold text-[#D97736] dark:text-[#F09A58]">
                            {row.newGrams}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 自动喂食器按份出粮开关 */}
          <div className="rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3.5 dark:border-[#302A25] dark:bg-[#24201C]">
            <label className="flex cursor-pointer items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                <Bot className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
                启用自动喂食器按份出粮换算
              </span>
              <input
                type="checkbox"
                checked={enableAutoFeeder}
                onChange={(e) => setEnableAutoFeeder(e.target.checked)}
                className="h-4 w-4 accent-[#D97736]"
              />
            </label>

            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#EFECE6] pt-3 dark:border-[#322C27]">
              {enableAutoFeeder && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    每份出粮克重（g/份）
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    step={0.5}
                    value={feederPortionGrams}
                    onChange={(e) => setFeederPortionGrams(e.target.value)}
                    className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-sm font-semibold tabular-nums dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                  每日喂食餐数
                </label>
                <select
                  value={mealsPerDay}
                  onChange={(e) => setMealsPerDay(e.target.value)}
                  className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-sm dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      每日 {n} 餐
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 零食扣减开关 */}
          <div className="rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3.5 dark:border-[#302A25] dark:bg-[#24201C]">
            <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
              <span>启用零食热量扣减（兽医 10% 原则）</span>
              <input
                type="checkbox"
                checked={enableTreatDeduction}
                onChange={(e) => setEnableTreatDeduction(e.target.checked)}
                className="h-4 w-4 accent-[#D97736]"
              />
            </label>
            {enableTreatDeduction && (
              <div className="mt-2.5 flex items-center gap-3 border-t border-[#EFECE6] pt-2.5 dark:border-[#322C27]">
                <input
                  type="range"
                  min={0}
                  max={15}
                  step={1}
                  value={treatCaloriePct}
                  onChange={(e) => setTreatCaloriePct(e.target.value)}
                  className="flex-1 accent-[#D97736]"
                />
                <span className="w-16 text-right text-xs font-bold tabular-nums text-[#D97736] dark:text-[#F09A58]">
                  {treatCaloriePct}% DER
                </span>
              </div>
            )}
          </div>

          {/* 实时试算预览 */}
          {preview && (
            <div className="rounded-xl border border-[#F5D7BE] bg-[#FFF8F2] p-3.5 text-xs dark:border-[#4A3424] dark:bg-[#2A2018]">
              <div className="flex items-center justify-between font-semibold text-[#8A3F13] dark:text-[#F0A76B]">
                <span>实时方案预览（按当前体重 {latestWeight} kg）</span>
                <span className="tabular-nums">
                  DER {preview.derKj} kJ ({preview.derKcal} kcal)
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="text-lg font-extrabold tabular-nums text-[#D97736] dark:text-[#F49D58]">
                  主粮 {preview.primaryFoodGrams} g/天
                </span>
                {preview.secondaryFoodGrams > 0 && (
                  <span className="font-semibold text-[#52463D] tabular-nums dark:text-[#DFD5CA]">
                    + 辅粮 {preview.secondaryFoodGrams} g/天
                  </span>
                )}
                {preview.feederPlan && (
                  <span className="rounded-md bg-[#D97736] px-2 py-0.5 font-semibold text-white tabular-nums">
                    喂食器 {preview.feederPlan.recommendedPortions} 份 (
                    {preview.feederPlan.actualGrams}g) · 分餐 [
                    {preview.feederPlan.mealDistribution.join('+')}]
                  </span>
                )}
              </div>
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
            className="flex items-center gap-1.5 rounded-xl bg-[#D97736] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#C26528]"
          >
            <Save className="h-4 w-4" />
            保存喂养方案
          </button>
        </div>
      </form>
    </div>
  );
};
