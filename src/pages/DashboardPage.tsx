import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calculator,
  ChevronDown,
  ChevronUp,
  Info,
  Package,
  Plus,
  Scale,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { PROJECT_INFO } from '../config/project';
import { useApp } from '../context/AppContext';
import { calculateDailyFeeding } from '../core/nutrition/engine';
import { getTodayISO } from '../core/nutrition/age';
import { round1 } from '../core/nutrition/units';
import type { CatProfile, FormulaSystem } from '../types/models';
import { CatFormModal } from '../components/CatFormModal';
import { FeedingPlanModal } from '../components/FeedingPlanModal';
import { QuickWeighModal } from '../components/QuickWeighModal';

interface DashboardPageProps {
  onNavigateCharts: (catId?: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigateCharts,
}) => {
  const {
    cats,
    foods,
    getPlanForCat,
    getRecordsForCat,
    getFoodById,
    addOrUpdateWeightRecord,
    saveCat,
    showStarNudge,
    dismissStarNudge,
    showToast,
  } = useApp();

  const [quickWeighOpen, setQuickWeighOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CatProfile | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [planModalCat, setPlanModalCat] = useState<CatProfile | null>(null);

  const [liveWeightInputs, setLiveWeightInputs] = useState<
    Record<string, string>
  >({});
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>(
    {}
  );

  const todayISO = getTodayISO();

  const cardModels = useMemo(() => {
    return cats.map((cat) => {
      const records = getRecordsForCat(cat.id);
      const latest = records.length > 0 ? records[records.length - 1] : undefined;
      const prev = records.length > 1 ? records[records.length - 2] : undefined;
      const plan = getPlanForCat(cat.id);
      const primaryFood = getFoodById(plan?.primaryFoodId);
      const secondaryFood = plan?.secondaryFoodId
        ? getFoodById(plan.secondaryFoodId)
        : undefined;

      const typedVal = liveWeightInputs[cat.id];
      const parsedTyped =
        typedVal !== undefined && typedVal !== '' ? parseFloat(typedVal) : NaN;
      const effectiveWeight =
        Number.isFinite(parsedTyped) && parsedTyped > 0.1
          ? parsedTyped
          : latest?.weightKg ?? 3.5;

      const isWeightDirty =
        Number.isFinite(parsedTyped) &&
        parsedTyped > 0.1 &&
        (!latest || Math.abs(parsedTyped - latest.weightKg) >= 0.005);

      const calc =
        primaryFood && plan
          ? calculateDailyFeeding({
              cat,
              currentWeightKg: effectiveWeight,
              primaryFood,
              secondaryFood,
              plan,
              dateISO: todayISO,
              recentRecords: records,
            })
          : null;

      const weightDelta =
        latest && prev
          ? Math.round((latest.weightKg - prev.weightKg) * 100) / 100
          : null;

      return {
        cat,
        records,
        latest,
        weightDelta,
        plan,
        primaryFood,
        secondaryFood,
        effectiveWeight,
        isWeightDirty,
        calc,
      };
    });
  }, [
    cats,
    getRecordsForCat,
    getPlanForCat,
    getFoodById,
    liveWeightInputs,
    todayISO,
  ]);

  const familySummary = useMemo(() => {
    let totalDryGrams = 0;
    let totalPortions = 0;
    let totalFeederGrams = 0;
    let hasFeeder = false;

    for (const m of cardModels) {
      if (!m.calc) continue;
      totalDryGrams += m.calc.primaryFoodGrams;
      if (m.calc.feederPlan) {
        hasFeeder = true;
        totalPortions += m.calc.feederPlan.recommendedPortions;
        totalFeederGrams += m.calc.feederPlan.actualGrams;
      }
    }

    const activeBag = foods.find(
      (f) => f.isActive && f.packageWeightG && f.packageWeightG > 0
    );
    const bagDays =
      activeBag?.packageWeightG && totalDryGrams > 0
        ? Math.floor(activeBag.packageWeightG / totalDryGrams)
        : null;

    return {
      totalDryGrams: round1(totalDryGrams),
      totalPortions,
      totalFeederGrams: round1(totalFeederGrams),
      hasFeeder,
      bagDays,
      activeBagName: activeBag?.name,
      activeBagWeightKg: activeBag?.packageWeightG
        ? round1(activeBag.packageWeightG / 1000)
        : null,
    };
  }, [cardModels, foods]);

  const handleGlobalFormulaSwitch = async (system: FormulaSystem) => {
    for (const cat of cats) {
      if (cat.formulaSystem !== system) {
        await saveCat({ ...cat, formulaSystem: system });
      }
    }
    showToast(
      system === 'wsava'
        ? '已全部切换为 WSAVA / AAHA 临床标准'
        : '已全部切换为 NRC 2006 / FEDIAF 科研标准'
    );
  };

  const handleSaveSingleWeight = async (catId: string, weightKg: number) => {
    await addOrUpdateWeightRecord({
      catId,
      recordedDate: todayISO,
      weightKg: Math.round(weightKg * 100) / 100,
      notes: '首页快速称重记录',
    });
    setLiveWeightInputs((prev) => {
      const next = { ...prev };
      delete next[catId];
      return next;
    });
    const name = cats.find((c) => c.id === catId)?.name ?? '';
    showToast(`已记录 ${name} 今日体重 ${weightKg.toFixed(2)} kg 并更新图表`);
  };

  const allUsingFediaf =
    cats.length > 0 && cats.every((c) => c.formulaSystem === 'fediaf');

  return (
    <div className="space-y-5">
      {/* 温柔的一次性开源 Star 轻提示条（累计实际使用 ≥2 次后才出现，关闭/点击后永不再弹） */}
      {showStarNudge && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#F2D5BC] bg-gradient-to-r from-[#FFF8F1] to-[#FFF2E4] px-4 py-3 text-xs shadow-2xs dark:border-[#4A3424] dark:from-[#2B2017] dark:to-[#241B14] sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-[#7D471F] dark:text-[#E9B487]">
            <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-500" />
            <span>
              <strong>喵算盘</strong>帮到你和毛孩子了吗？本项目完全免费开源且零广告，欢迎去 GitHub 点一颗 ⭐ Star 鼓励作者~
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={PROJECT_INFO.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={dismissStarNudge}
              className="inline-flex items-center gap-1 rounded-xl bg-[#D97736] px-3 py-1.5 font-semibold text-white shadow-2xs transition hover:bg-[#C26528]"
            >
              <Star className="h-3.5 w-3.5 fill-white" />
              去点 Star
            </a>
            <button
              type="button"
              onClick={dismissStarNudge}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-medium text-[#8C6849] hover:bg-black/5 dark:text-[#BCA08A] dark:hover:bg-white/5"
            >
              <X className="h-3.5 w-3.5" />
              不再提示
            </button>
          </div>
        </div>
      )}

      {/* 顶部家庭喂食驾驶舱总览 */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold tracking-tight text-[#2C241E] dark:text-[#F5EFE8]">
                今日科学喂食驾驶舱
              </h2>
              <span className="rounded-full bg-[#FAF4EC] px-2.5 py-0.5 text-xs font-medium text-[#8C6849] tabular-nums dark:bg-[#2C231C] dark:text-[#D9A77A]">
                {todayISO} · 共 {cats.length} 只猫
              </span>
            </div>
            <p className="mt-1 text-xs text-[#7D6E63] dark:text-[#9E9287]">
              实时依据生日自动算龄，直接在卡片输入当前体重即可动态试算并一键入库
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {cats.length > 0 && (
              <div className="inline-flex rounded-xl border border-[#E7DFD5] bg-[#FAF7F2] p-0.5 text-xs dark:border-[#362F29] dark:bg-[#171411]">
                <button
                  type="button"
                  onClick={() => handleGlobalFormulaSwitch('wsava')}
                  className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                    !allUsingFediaf
                      ? 'bg-white text-[#D97736] shadow-xs dark:bg-[#2D251E] dark:text-[#F09A58]'
                      : 'text-[#7D6E63] hover:text-[#2C241E] dark:text-[#9E9287] dark:hover:text-[#F3EDE6]'
                  }`}
                >
                  WSAVA 临床
                </button>
                <button
                  type="button"
                  onClick={() => handleGlobalFormulaSwitch('fediaf')}
                  className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                    allUsingFediaf
                      ? 'bg-white text-[#D97736] shadow-xs dark:bg-[#2D251E] dark:text-[#F09A58]'
                      : 'text-[#7D6E63] hover:text-[#2C241E] dark:text-[#9E9287] dark:hover:text-[#F3EDE6]'
                  }`}
                >
                  NRC / FEDIAF
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setQuickWeighOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-[#D97736] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#C26528]"
            >
              <Scale className="h-4 w-4" />
              批量录入今日体重
            </button>
          </div>
        </div>

        {/* 关键汇总指标条 */}
        {cats.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#F3EFE9] pt-4 dark:border-[#2C2621] sm:grid-cols-4">
            <div className="rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 dark:bg-[#25211D]">
              <div className="text-[11px] font-medium text-[#8C7B6E] dark:text-[#9E9287]">
                全家日理论主粮
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-[#2C241E] dark:text-[#F3EDE6]">
                {familySummary.totalDryGrams}{' '}
                <span className="text-xs font-medium text-[#7D6E63] dark:text-[#9E9287]">
                  g/天
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#FFF6EE] px-3.5 py-2.5 dark:bg-[#2C2118]">
              <div className="flex items-center gap-1 text-[11px] font-medium text-[#A35421] dark:text-[#E7A16B]">
                <Bot className="h-3.5 w-3.5" />
                喂食器日合计
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-[#D97736] dark:text-[#F49D58]">
                {familySummary.hasFeeder
                  ? `${familySummary.totalPortions} 份`
                  : '未开启'}
                {familySummary.hasFeeder && (
                  <span className="ml-1 inline-block whitespace-nowrap text-xs font-medium text-[#A35421] dark:text-[#E7A16B]">
                    ({familySummary.totalFeederGrams}g)
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 dark:bg-[#25211D]">
              <div className="text-[11px] font-medium text-[#8C7B6E] dark:text-[#9E9287]">
                当前主粮代谢能
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-[#2C241E] dark:text-[#F3EDE6]">
                {foods[0]?.meKjPer100g ?? '--'}{' '}
                <span className="text-xs font-medium text-[#7D6E63] dark:text-[#9E9287]">
                  kJ/100g
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 dark:bg-[#25211D]">
              <div className="flex items-center gap-1 text-[11px] font-medium text-[#8C7B6E] dark:text-[#9E9287]">
                <Package className="h-3.5 w-3.5" />
                单袋粮预计可吃
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-[#2C241E] dark:text-[#F3EDE6]">
                {familySummary.bagDays !== null
                  ? `约 ${familySummary.bagDays} 天`
                  : '--'}
                {familySummary.activeBagWeightKg && (
                  <span className="ml-1 inline-block whitespace-nowrap text-xs font-medium text-[#7D6E63] dark:text-[#9E9287]">
                    ({familySummary.activeBagWeightKg}kg袋)
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 空状态引导 */}
      {cats.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DFD6CA] bg-white px-6 py-16 text-center dark:border-[#3A332C] dark:bg-[#1E1B18]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF0E4] text-[#D97736] dark:bg-[#312319] dark:text-[#F09A58]">
            <Sparkles className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-[#2C241E] dark:text-[#F3EDE6]">
            还没有添加猫咪档案
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#7D6E63] dark:text-[#9E9287]">
            添加你的第一只猫咪并设置猫粮代谢能（kJ/100g），系统即可依据国际兽医标准自动计算每日克重与自动喂食器份数。
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingCat(null);
              setCatModalOpen(true);
            }}
            className="mt-5 flex items-center gap-1.5 rounded-xl bg-[#D97736] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#C26528]"
          >
            <Plus className="h-4 w-4" />
            添加第一只猫咪
          </button>
        </div>
      ) : (
        /* 多猫卡片网格 */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {cardModels.map(
            ({
              cat,
              latest,
              weightDelta,
              plan,
              primaryFood,
              secondaryFood,
              effectiveWeight,
              isWeightDirty,
              calc,
            }) => {
              const showSteps = !!expandedSteps[cat.id];
              const mealLabels =
                calc?.feederPlan?.mealsPerDay === 4
                  ? ['早', '午', '晚', '夜']
                  : calc?.feederPlan?.mealsPerDay === 3
                    ? ['早', '午', '晚']
                    : calc?.feederPlan?.mealsPerDay === 2
                      ? ['早', '晚']
                      : calc?.feederPlan?.mealDistribution.map(
                          (_, i) => `餐${i + 1}`
                        ) ?? [];

              return (
                <article
                  key={cat.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#EFECE6] bg-white shadow-xs transition hover:shadow-md dark:border-[#2E2924] dark:bg-[#1E1B18] dark:hover:border-[#3E3630]"
                >
                  <div
                    className="h-1.5 w-full"
                    style={{ backgroundColor: cat.avatarColor }}
                  />

                  <div className="flex flex-1 flex-col p-5">
                    {/* 猫咪抬头 */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold text-white shadow-xs"
                          style={{ backgroundColor: cat.avatarColor }}
                        >
                          {cat.name.slice(0, 1)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="truncate text-base font-extrabold text-[#2C241E] dark:text-[#F5EFE8]">
                              {cat.name}
                            </h3>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                cat.isNeutered
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}
                            >
                              {cat.isNeutered ? '已绝育' : '未绝育'}
                            </span>
                          </div>
                          <p className="truncate text-xs text-[#8C7B6E] dark:text-[#9E9287]">
                            {cat.breed}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPlanModalCat(cat)}
                          title="调整喂养与喂食器方案"
                          className="rounded-lg p-1.5 text-[#8C7B6E] hover:bg-[#F5F1EB] hover:text-[#2C241E] dark:text-[#9E9287] dark:hover:bg-[#2B2622] dark:hover:text-[#F3EDE6]"
                        >
                          <SlidersHorizontal className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(cat);
                            setCatModalOpen(true);
                          }}
                          title="编辑猫咪档案"
                          className="rounded-lg p-1.5 text-[#8C7B6E] hover:bg-[#F5F1EB] hover:text-[#2C241E] dark:text-[#9E9287] dark:hover:bg-[#2B2622] dark:hover:text-[#F3EDE6]"
                        >
                          <Settings2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* 实时精准年龄与生命阶段 */}
                    {calc && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="rounded-lg bg-[#FAF7F2] px-2.5 py-1 font-semibold text-[#52463D] tabular-nums dark:bg-[#26221E] dark:text-[#DED4C9]">
                          年龄：{calc.age.formatted}
                        </span>
                        <span className="rounded-lg bg-[#FFF5EC] px-2.5 py-1 font-medium text-[#B85A1F] dark:bg-[#312319] dark:text-[#F0A76B]">
                          {calc.stageLabel}
                        </span>
                      </div>
                    )}

                    {/* 运行时实时输入当前体重区域 */}
                    <div className="mt-4 rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3 dark:border-[#302A25] dark:bg-[#24201C]">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-medium text-[#8C7B6E] dark:text-[#A3968B]">
                            当前体重（可直接输入试算）
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#9A8B7E] dark:text-[#8E8278]">
                            {latest ? (
                              <span>最近记录：{latest.recordedDate}</span>
                            ) : (
                              <span>尚未记录</span>
                            )}
                            {weightDelta !== null && weightDelta !== 0 && (
                              <span
                                className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                                  weightDelta > 0
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {weightDelta > 0 ? (
                                  <TrendingUp className="h-3 w-3" />
                                ) : (
                                  <TrendingDown className="h-3 w-3" />
                                )}
                                {weightDelta > 0 ? '+' : ''}
                                {weightDelta} kg
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.05"
                            min="0.1"
                            max="25"
                            value={
                              liveWeightInputs[cat.id] !== undefined
                                ? liveWeightInputs[cat.id]
                                : String(effectiveWeight)
                            }
                            onChange={(e) =>
                              setLiveWeightInputs((prev) => ({
                                ...prev,
                                [cat.id]: e.target.value,
                              }))
                            }
                            aria-label={`${cat.name}当前体重(kg)`}
                            className="w-20 rounded-lg border border-[#DDD4C8] bg-white px-2 py-1 text-right text-base font-extrabold tabular-nums text-[#2C241E] focus:border-[#D97736] focus:outline-none dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                          />
                          <span className="text-xs font-semibold text-[#7D6E63] dark:text-[#A3968B]">
                            kg
                          </span>
                        </div>
                      </div>

                      {isWeightDirty && (
                        <div className="mt-2.5 flex items-center justify-between border-t border-[#EFECE6] pt-2 dark:border-[#322C27]">
                          <span className="text-[11px] text-[#B85A1F] dark:text-[#F09A58]">
                            已按新体重实时重算
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setLiveWeightInputs((prev) => {
                                  const next = { ...prev };
                                  delete next[cat.id];
                                  return next;
                                })
                              }
                              className="rounded-lg px-2 py-1 text-[11px] text-[#7D6E63] hover:bg-[#EFECE6] dark:text-[#A3968B] dark:hover:bg-[#312B26]"
                            >
                              还原
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleSaveSingleWeight(cat.id, effectiveWeight)
                              }
                              className="rounded-lg bg-[#D97736] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#C26528]"
                            >
                              保存为今日记录
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 核心计算结果：每日推荐克重 & 喂食器排餐 */}
                    {calc && primaryFood ? (
                      <div className="mt-4 flex-1 space-y-3">
                        <div className="rounded-xl bg-gradient-to-br from-[#FFF8F1] to-[#FFF2E4] p-4 ring-1 ring-[#F5DFC9] dark:from-[#2C2119] dark:to-[#241B14] dark:ring-[#4A3424]">
                          <div className="flex items-baseline justify-between">
                            <span className="text-xs font-semibold text-[#8A4A1C] dark:text-[#E9A975]">
                              每日推荐喂食克重
                            </span>
                            <span className="text-[11px] font-medium text-[#A36A3F] tabular-nums dark:text-[#C9966E]">
                              {calc.derKj} kJ ({calc.derKcal} kcal)
                            </span>
                          </div>

                          <div className="mt-1.5 flex items-baseline gap-2">
                            <span className="text-3xl font-black tracking-tight tabular-nums text-[#C96424] dark:text-[#F59E56]">
                              {calc.primaryFoodGrams}
                            </span>
                            <span className="text-sm font-bold text-[#9C5221] dark:text-[#E29A63]">
                              g / 天
                            </span>
                            {calc.secondaryFoodGrams > 0 && secondaryFood && (
                              <span className="text-xs font-semibold text-[#52463D] tabular-nums dark:text-[#DFD5CA]">
                                + {secondaryFood.name} {calc.secondaryFoodGrams}g
                              </span>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#8C6849] tabular-nums dark:text-[#BCA08A]">
                            <span>
                              双体系参考区间：{calc.recommendedRangeGrams[0]} –{' '}
                              {calc.recommendedRangeGrams[1]} g
                            </span>
                            <span>{primaryFood.meKjPer100g} kJ/100g</span>
                          </div>
                        </div>

                        {/* 自动喂食器按份出粮卡片 */}
                        {calc.feederPlan ? (
                          <div className="rounded-xl border border-[#EFECE6] bg-white p-3.5 dark:border-[#302A25] dark:bg-[#24201C]">
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-1.5 text-xs font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                                <Bot className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
                                自动喂食器（{calc.feederPlan.portionGrams}g/份）
                              </span>
                              <span className="rounded-lg bg-[#2C241E] px-2.5 py-0.5 text-xs font-bold text-white tabular-nums dark:bg-[#D97736] dark:text-white">
                                {calc.feederPlan.recommendedPortions} 份 ={' '}
                                {calc.feederPlan.actualGrams}g
                              </span>
                            </div>

                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {calc.feederPlan.mealDistribution.map((cnt, idx) => (
                                <span
                                  key={idx}
                                  className="rounded-lg bg-[#FAF7F2] px-2.5 py-1 text-xs font-semibold text-[#52463D] tabular-nums dark:bg-[#191613] dark:text-[#E2D8CE]"
                                >
                                  {mealLabels[idx]} {cnt} 份
                                  <span className="ml-0.5 text-[10px] font-normal text-[#8C7B6E] dark:text-[#9E9287]">
                                    ({cnt * calc.feederPlan!.portionGrams}g)
                                  </span>
                                </span>
                              ))}
                            </div>

                            <div className="mt-2 text-[11px] leading-relaxed text-[#7D6E63] tabular-nums dark:text-[#A3968B]">
                              日误差：
                              <strong className="text-[#52463D] dark:text-[#DFD5CA]">
                                {calc.feederPlan.dailyDeltaGrams >= 0 ? '+' : ''}
                                {calc.feederPlan.dailyDeltaGrams}g (
                                {calc.feederPlan.dailyDeltaPct >= 0 ? '+' : ''}
                                {calc.feederPlan.dailyDeltaPct}%)
                              </strong>
                              {calc.feederPlan.alternateDayPlan && (
                                <span className="ml-1.5 text-[#B85A1F] dark:text-[#F09A58]">
                                  · 进阶建议：单/双日{' '}
                                  {calc.feederPlan.alternateDayPlan.dayAPortions}/
                                  {calc.feederPlan.alternateDayPlan.dayBPortions}{' '}
                                  份交替（均{' '}
                                  {calc.feederPlan.alternateDayPlan.averageGrams}
                                  g）
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between rounded-xl border border-[#EFECE6] bg-[#FCFBF9] px-3.5 py-2.5 text-xs text-[#52463D] tabular-nums dark:border-[#302A25] dark:bg-[#24201C] dark:text-[#DFD5CA]">
                            <span>
                              手工称重参考（每日 {plan?.mealsPerDay ?? 3} 餐）
                            </span>
                            <strong>约 {calc.gramsPerMeal} g / 餐</strong>
                          </div>
                        )}

                        {/* 安全预警 */}
                        {calc.alerts.map((alert) => (
                          <div
                            key={alert.code}
                            className={`flex items-start gap-2 rounded-xl p-3 text-xs ${
                              alert.level === 'danger'
                                ? 'bg-rose-50 text-rose-900 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:ring-rose-900/70'
                                : alert.level === 'warning'
                                  ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-900/70'
                                  : 'bg-sky-50 text-sky-900 ring-1 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:ring-sky-900/70'
                            }`}
                          >
                            {alert.level === 'info' ? (
                              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            )}
                            <div>
                              <div className="font-semibold">{alert.title}</div>
                              <div className="mt-0.5 opacity-90">
                                {alert.detail}
                              </div>
                            </div>
                          </div>
                        ))}

                        {/* 透明计算链路折叠面板 */}
                        <div className="border-t border-[#F3EFE9] pt-2.5 dark:border-[#2C2621]">
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSteps((prev) => ({
                                  ...prev,
                                  [cat.id]: !prev[cat.id],
                                }))
                              }
                              className="flex items-center gap-1 text-xs font-medium text-[#7D6E63] hover:text-[#D97736] dark:text-[#A3968B] dark:hover:text-[#F09A58]"
                            >
                              <Calculator className="h-3.5 w-3.5" />
                              透明计算公式
                              {showSteps ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => onNavigateCharts(cat.id)}
                              className="text-xs font-semibold text-[#D97736] hover:underline dark:text-[#F09A58]"
                            >
                              查看成长图表 →
                            </button>
                          </div>

                          {showSteps && (
                            <div className="mt-2.5 space-y-2 rounded-xl bg-[#FAF7F2] p-3 text-[11px] dark:bg-[#171411]">
                              {calc.steps.map((st, idx) => (
                                <div
                                  key={idx}
                                  className="border-b border-[#EFECE6] pb-1.5 last:border-none last:pb-0 dark:border-[#2A2521]"
                                >
                                  <div className="flex items-center justify-between font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                                    <span>{st.label}</span>
                                    <span className="tabular-nums text-[#B85A1F] dark:text-[#F09A58]">
                                      {st.result}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 font-mono text-[10px] text-[#7D6E63] dark:text-[#A3968B]">
                                    {st.formula}
                                  </div>
                                  {st.note && (
                                    <div className="mt-0.5 text-[10px] text-[#8C7B6E] dark:text-[#8E8278]">
                                      {st.note}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                        请先在“猫粮库”中添加至少一款主粮以启用自动算粮。
                      </div>
                    )}
                  </div>
                </article>
              );
            }
          )}
        </div>
      )}

      <QuickWeighModal
        open={quickWeighOpen}
        onClose={() => setQuickWeighOpen(false)}
      />
      <CatFormModal
        open={catModalOpen}
        editingCat={editingCat}
        onClose={() => setCatModalOpen(false)}
      />
      <FeedingPlanModal
        open={!!planModalCat}
        cat={planModalCat}
        onClose={() => setPlanModalCat(null)}
      />
    </div>
  );
};
