import React, { useState } from 'react';
import {
  Calculator,
  Edit3,
  Package,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { createId, useApp } from '../context/AppContext';
import {
  estimateFoodMe,
  fromKjPer100g,
  round1,
  toKjPer100g,
  type MeInputUnit,
} from '../core/nutrition/units';
import type { FoodCategory, FoodItem } from '../types/models';

const CATEGORY_LABEL: Record<FoodCategory, string> = {
  dry: '膨化/烘焙干粮',
  wet: '主食罐 / 湿粮',
  freeze_dried: '主食冻干',
  raw_cooked: '生骨肉 / 熟自制',
  treat: '零食 / 副食罐',
};

export const FoodsPage: React.FC = () => {
  const { foods, feedingPlans, saveFood, deleteFood } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFood, setEditingFood] = useState<FoodItem | null>(null);

  const [brand, setBrand] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<FoodCategory>('dry');
  const [inputUnit, setInputUnit] = useState<MeInputUnit>('kj_per_100g');
  const [meInputVal, setMeInputVal] = useState('1650');
  const [isMeEstimated, setIsMeEstimated] = useState(false);
  const [packageWeightG, setPackageWeightG] = useState('5000');
  const [packagePrice, setPackagePrice] = useState('');
  const [notes, setNotes] = useState('');

  const [showEstimator, setShowEstimator] = useState(false);
  const [proteinPct, setProteinPct] = useState('40');
  const [fatPct, setFatPct] = useState('18');
  const [fiberPct, setFiberPct] = useState('3');
  const [moisturePct, setMoisturePct] = useState('10');
  const [ashPct, setAshPct] = useState('8');

  const openNewModal = () => {
    setEditingFood(null);
    setBrand('');
    setName('');
    setCategory('dry');
    setInputUnit('kj_per_100g');
    setMeInputVal('1650');
    setIsMeEstimated(false);
    setPackageWeightG('5000');
    setPackagePrice('');
    setNotes('');
    setShowEstimator(false);
    setModalOpen(true);
  };

  const openEditModal = (food: FoodItem) => {
    setEditingFood(food);
    setBrand(food.brand);
    setName(food.name);
    setCategory(food.category);
    setInputUnit('kj_per_100g');
    setMeInputVal(String(food.meKjPer100g));
    setIsMeEstimated(food.isMeEstimated);
    setPackageWeightG(food.packageWeightG ? String(food.packageWeightG) : '');
    setPackagePrice(food.packagePrice ? String(food.packagePrice) : '');
    setNotes(food.notes);
    setShowEstimator(false);
    setModalOpen(true);
  };

  const canonicalKj100g = round1(
    toKjPer100g(parseFloat(meInputVal) || 0, inputUnit)
  );
  const previewKcalKg = Math.round(
    fromKjPer100g(canonicalKj100g, 'kcal_per_kg')
  );

  const estimation = estimateFoodMe({
    proteinPct: parseFloat(proteinPct) || 0,
    fatPct: parseFloat(fatPct) || 0,
    fiberPct: parseFloat(fiberPct) || 0,
    moisturePct: parseFloat(moisturePct) || 0,
    ashPct: parseFloat(ashPct) || 0,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || canonicalKj100g <= 0) return;
    const now = new Date().toISOString();
    const item: FoodItem = {
      id: editingFood?.id ?? createId('food'),
      brand: brand.trim(),
      name: name.trim(),
      category,
      meKjPer100g: canonicalKj100g,
      isMeEstimated,
      packageWeightG: packageWeightG ? parseFloat(packageWeightG) : undefined,
      packagePrice: packagePrice ? parseFloat(packagePrice) : undefined,
      isActive: editingFood?.isActive ?? true,
      notes: notes.trim(),
      createdAt: editingFood?.createdAt ?? now,
      updatedAt: now,
    };
    await saveFood(item);
    setModalOpen(false);
  };

  const inputCls =
    'w-full rounded-xl border border-[#E5DDD3] bg-white px-3 py-2 text-sm text-[#2C241E] focus:border-[#D97736] focus:outline-none dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#2C241E] dark:text-[#F5EFE8]">
            猫粮与食物代谢能库
          </h2>
          <p className="text-xs text-[#7D6E63] dark:text-[#9E9287]">
            主存储单位为 kJ/100g，录入时支持 kcal/kg、kcal/100g 自动换算及无标 ME 估算
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="flex items-center gap-1.5 rounded-xl bg-[#D97736] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#C26528]"
        >
          <Plus className="h-4 w-4" />
          添加猫粮 / 湿粮
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {foods.map((food) => {
          const kcalKg = Math.round(
            fromKjPer100g(food.meKjPer100g, 'kcal_per_kg')
          );
          const usedByCount = feedingPlans.filter(
            (p) => p.primaryFoodId === food.id || p.secondaryFoodId === food.id
          ).length;

          return (
            <div
              key={food.id}
              className="flex flex-col justify-between rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-full bg-[#FAF4EC] px-2.5 py-0.5 text-[10px] font-semibold text-[#9A5B2C] dark:bg-[#2F231A] dark:text-[#E7A16B]">
                      {CATEGORY_LABEL[food.category]}
                    </span>
                    <h3 className="mt-1.5 text-base font-extrabold text-[#2C241E] dark:text-[#F5EFE8]">
                      {food.name}
                    </h3>
                    {food.brand && (
                      <p className="text-xs text-[#8C7B6E] dark:text-[#9E9287]">
                        {food.brand}
                      </p>
                    )}
                  </div>

                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(food)}
                      className="rounded-lg p-1.5 text-[#8C7B6E] hover:bg-[#F5F1EB] hover:text-[#2C241E] dark:text-[#9E9287] dark:hover:bg-[#2B2622] dark:hover:text-[#F3EDE6]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {foods.length > 1 && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (
                            window.confirm(`确定移除猫粮「${food.name}」吗？`)
                          ) {
                            await deleteFood(food.id);
                          }
                        }}
                        className="rounded-lg p-1.5 text-[#8C7B6E] hover:bg-rose-50 hover:text-rose-600 dark:text-[#9E9287] dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 代谢能大数字展示 */}
                <div className="mt-4 rounded-xl bg-[#FFF8F2] p-3.5 ring-1 ring-[#F5E0CC] dark:bg-[#2B2118] dark:ring-[#4A3424]">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[#8C6849] dark:text-[#D9A77A]">
                      代谢能 (ME)
                    </span>
                    {food.isMeEstimated && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                        成分估算值
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-2xl font-black tabular-nums text-[#D97736] dark:text-[#F59E56]">
                      {food.meKjPer100g}
                    </span>
                    <span className="text-xs font-bold text-[#9C5221] dark:text-[#E29A63]">
                      kJ / 100g
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8C7B6E] tabular-nums dark:text-[#BCA08A]">
                    ≈ {kcalKg} kcal/kg（{round1(kcalKg / 10)} kcal/100g）
                  </div>
                </div>

                {food.notes && (
                  <p className="mt-3 text-xs leading-relaxed text-[#7D6E63] dark:text-[#A3968B]">
                    {food.notes}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#F3EFE9] pt-3 text-xs text-[#7D6E63] tabular-nums dark:border-[#2C2621] dark:text-[#9E9287]">
                <span className="flex items-center gap-1">
                  <Package className="h-3.5 w-3.5" />
                  {food.packageWeightG
                    ? `${round1(food.packageWeightG / 1000)} kg/袋`
                    : '未填规格'}
                  {food.packagePrice ? ` · ¥${food.packagePrice}` : ''}
                </span>
                <span className="font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                  {usedByCount} 只猫在吃
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 新增/编辑猫粮弹窗 */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-transparent bg-white shadow-2xl dark:border-[#322C27] dark:bg-[#1E1B18]"
          >
            <div className="flex items-center justify-between border-b border-[#EFECE6] px-5 py-4 dark:border-[#2E2924]">
              <h3 className="text-base font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                {editingFood ? `编辑食物 · ${editingFood.name}` : '添加新猫粮 / 湿粮'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#7D6E63] hover:bg-[#F5F1EB] dark:text-[#A3968B] dark:hover:bg-[#2B2622]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    品牌（选填）
                  </label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="如：渴望、百利、皇家"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    粮名 / 口味 *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="如：六种鱼全期猫粮、主食鸡肉罐"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    食物分类
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FoodCategory)}
                    className={inputCls}
                  >
                    {(Object.keys(CATEGORY_LABEL) as FoodCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {CATEGORY_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    代谢能录入单位
                  </label>
                  <select
                    value={inputUnit}
                    onChange={(e) => {
                      const nextUnit = e.target.value as MeInputUnit;
                      const converted = fromKjPer100g(canonicalKj100g, nextUnit);
                      setInputUnit(nextUnit);
                      setMeInputVal(
                        nextUnit === 'kcal_per_kg'
                          ? String(Math.round(converted))
                          : String(round1(converted))
                      );
                    }}
                    className={inputCls}
                  >
                    <option value="kj_per_100g">kJ / 100g（推荐默认）</option>
                    <option value="kcal_per_kg">kcal / kg（欧美常见）</option>
                    <option value="kcal_per_100g">kcal / 100g（罐头常见）</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-[#F5DFC9] bg-[#FFF8F2] p-3.5 dark:border-[#4A3424] dark:bg-[#2A2018]">
                <div className="flex items-center justify-between gap-3">
                  <label className="text-xs font-bold text-[#8A4A1C] dark:text-[#E9A975]">
                    代谢能数值 *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowEstimator((v) => !v)}
                    className="flex items-center gap-1 text-xs font-semibold text-[#D97736] hover:underline dark:text-[#F09A58]"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    {showEstimator ? '收起估算器' : '包装没标 ME？用成分表估算'}
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="10"
                    required
                    value={meInputVal}
                    onChange={(e) => {
                      setMeInputVal(e.target.value);
                      setIsMeEstimated(false);
                    }}
                    className="w-40 rounded-xl border border-[#E5C5A8] bg-white px-3 py-2 text-lg font-extrabold tabular-nums text-[#2C241E] focus:border-[#D97736] focus:outline-none dark:border-[#5D402C] dark:bg-[#171411] dark:text-[#F3EDE6]"
                  />
                  <span className="text-xs font-semibold text-[#7D6E63] dark:text-[#C5B8AC]">
                    {inputUnit === 'kj_per_100g'
                      ? 'kJ/100g'
                      : inputUnit === 'kcal_per_kg'
                        ? 'kcal/kg'
                        : 'kcal/100g'}
                  </span>
                </div>
                <div className="mt-1.5 text-[11px] text-[#8C6849] tabular-nums dark:text-[#C9966E]">
                  统一存为：<strong>{canonicalKj100g} kJ/100g</strong>（≈{' '}
                  {previewKcalKg} kcal/kg）
                </div>
              </div>

              {showEstimator && (
                <div className="space-y-3 rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3.5 text-xs dark:border-[#302A25] dark:bg-[#24201C]">
                  <div className="font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                    包装营养保证值 → 代谢能估算工具
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {[
                      ['粗蛋白%', proteinPct, setProteinPct],
                      ['粗脂肪%', fatPct, setFatPct],
                      ['粗纤维%', fiberPct, setFiberPct],
                      ['水分%', moisturePct, setMoisturePct],
                      ['粗灰分%', ashPct, setAshPct],
                    ].map(([label, val, setter]) => (
                      <div key={label as string}>
                        <label className="mb-0.5 block text-[11px] text-[#7D6E63] dark:text-[#A3968B]">
                          {label as string}
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={val as string}
                          onChange={(e) =>
                            (
                              setter as React.Dispatch<
                                React.SetStateAction<string>
                              >
                            )(e.target.value)
                          }
                          className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2 py-1 tabular-nums dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                        />
                      </div>
                    ))}
                  </div>
                  {estimation.warning && (
                    <p className="text-rose-600 dark:text-rose-400">
                      {estimation.warning}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-2.5 ring-1 ring-[#EFECE6] tabular-nums dark:bg-[#171411] dark:ring-[#322C27]">
                    <div>
                      <div>
                        推算碳水(NFE)：<strong>{estimation.nfePct}%</strong>
                      </div>
                      <div className="mt-0.5 text-[#7D6E63] dark:text-[#A3968B]">
                        NRC 2006（推荐）：
                        <strong className="text-[#D97736] dark:text-[#F09A58]">
                          {estimation.nrc2006KjPer100g} kJ/100g
                        </strong>{' '}
                        · 改良阿特沃特：{estimation.modifiedAtwaterKjPer100g} kJ/100g
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setInputUnit('kj_per_100g');
                          setMeInputVal(String(estimation.nrc2006KjPer100g));
                          setIsMeEstimated(true);
                        }}
                        className="rounded-lg bg-[#D97736] px-2.5 py-1 font-semibold text-white hover:bg-[#C26528]"
                      >
                        填入 NRC 估算
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInputUnit('kj_per_100g');
                          setMeInputVal(
                            String(estimation.modifiedAtwaterKjPer100g)
                          );
                          setIsMeEstimated(true);
                        }}
                        className="rounded-lg border border-[#DDD4C8] px-2.5 py-1 font-semibold text-[#52463D] hover:bg-[#FAF7F2] dark:border-[#3D352E] dark:text-[#DFD5CA] dark:hover:bg-[#26221E]"
                      >
                        填入阿特沃特
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    单袋/单罐净重（g，选填）
                  </label>
                  <input
                    type="number"
                    step="10"
                    value={packageWeightG}
                    onChange={(e) => setPackageWeightG(e.target.value)}
                    placeholder="如 5000 表示 5kg 袋"
                    className={`${inputCls} tabular-nums`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    参考价格（元，选填）
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={packagePrice}
                    onChange={(e) => setPackagePrice(e.target.value)}
                    placeholder="如 320"
                    className={`${inputCls} tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                  备注（选填）
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="如：颗粒大小适中，适合 10g 喂食器不卡粮"
                  className="w-full rounded-xl border border-[#E5DDD3] bg-white px-3 py-2 text-xs text-[#2C241E] dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#EFECE6] bg-[#FAF8F5] px-5 py-3.5 dark:border-[#2E2924] dark:bg-[#191613]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-[#6E6055] hover:bg-[#EFECE6] dark:text-[#ADA095] dark:hover:bg-[#2B2622]"
              >
                取消
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-[#D97736] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#C26528]"
              >
                <Save className="h-4 w-4" />
                保存到猫粮库
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
