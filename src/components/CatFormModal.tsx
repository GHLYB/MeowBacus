import React, { useEffect, useState } from 'react';
import { HelpCircle, Info, Save, X } from 'lucide-react';
import { createId, useApp } from '../context/AppContext';
import { calculateCatAge } from '../core/nutrition/age';
import { round1 } from '../core/nutrition/units';
import { CAT_AVATAR_COLORS } from '../storage/seed';
import type {
  ActivityLevel,
  CatProfile,
  FeedingGoal,
  FormulaSystem,
  Gender,
} from '../types/models';
import { BcsGuideModal } from './BcsGuideModal';

interface CatFormModalProps {
  open: boolean;
  editingCat?: CatProfile | null;
  onClose: () => void;
}

const DEFAULT_OPTIONS = {
  largeLateMaturingBreed: false,
  enableBcsManagement: false,
  enableSeniorDigestibilityBoost: false,
  enableReproductiveMode: false,
  enablePersonalFactor: false,
  useSmoothKittenCurve: true,
};

/**
 * 根据幼猫当前月龄与体重，给出经验参考成年体重区间（仅供参考，不强行覆盖用户输入）
 */
function estimateExpectedAdultRange(
  currentWeightKg: number,
  exactMonths: number,
  isLargeBreed: boolean
): [number, number] | null {
  if (currentWeightKg <= 0.2 || exactMonths < 2 || exactMonths >= 11.5) {
    return null;
  }
  const adultAge = isLargeBreed ? 18 : 12;
  const normalizedM = (exactMonths / adultAge) * 12;
  // 经验生长比例曲线（2m~0.24, 3m~0.35, 4m~0.48, 6m~0.68, 8m~0.82, 10m~0.92）
  const anchors: ReadonlyArray<readonly [number, number]> = [
    [2, 0.24],
    [3, 0.35],
    [4, 0.48],
    [6, 0.68],
    [8, 0.82],
    [10, 0.92],
    [12, 0.98],
  ];
  let ratio = 0.7;
  if (normalizedM <= anchors[0][0]) {
    ratio = anchors[0][1];
  } else if (normalizedM >= anchors[anchors.length - 1][0]) {
    ratio = anchors[anchors.length - 1][1];
  } else {
    for (let i = 0; i < anchors.length - 1; i++) {
      const [m0, r0] = anchors[i];
      const [m1, r1] = anchors[i + 1];
      if (normalizedM >= m0 && normalizedM <= m1) {
        ratio = r0 + ((normalizedM - m0) / (m1 - m0)) * (r1 - r0);
        break;
      }
    }
  }
  const center = currentWeightKg / ratio;
  const low = Math.max(2.5, round1(center * 0.9));
  const high = Math.min(11.0, round1(center * 1.1));
  return [low, high];
}

export const CatFormModal: React.FC<CatFormModalProps> = ({
  open,
  editingCat,
  onClose,
}) => {
  const { saveCat, getLatestWeightForCat } = useApp();
  const [bcsGuideOpen, setBcsGuideOpen] = useState(false);

  const [name, setName] = useState('');
  const [breed, setBreed] = useState('');
  const [avatarColor, setAvatarColor] = useState(CAT_AVATAR_COLORS[0]);
  const [gender, setGender] = useState<Gender>('unknown');
  const [birthday, setBirthday] = useState('2025-06-01');
  const [isNeutered, setIsNeutered] = useState(true);
  const [neuteredDate, setNeuteredDate] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('normal');
  const [goal, setGoal] = useState<FeedingGoal>('auto');
  const [bcsScore, setBcsScore] = useState(5);
  const [idealWeightKg, setIdealWeightKg] = useState('');
  const [personalFactor, setPersonalFactor] = useState('1.0');
  const [formulaSystem, setFormulaSystem] = useState<FormulaSystem>('wsava');
  const [lactationKittenCount, setLactationKittenCount] = useState('3');
  const [lactationWeek, setLactationWeek] = useState('3');
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [notes, setNotes] = useState('');
  const [initialWeightKg, setInitialWeightKg] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingCat) {
      setName(editingCat.name);
      setBreed(editingCat.breed);
      setAvatarColor(editingCat.avatarColor);
      setGender(editingCat.gender);
      setBirthday(editingCat.birthday);
      setIsNeutered(editingCat.isNeutered);
      setNeuteredDate(editingCat.neuteredDate ?? '');
      setActivityLevel(editingCat.activityLevel);
      setGoal(editingCat.goal);
      setBcsScore(editingCat.bcsScore);
      setIdealWeightKg(
        editingCat.idealWeightKg ? String(editingCat.idealWeightKg) : ''
      );
      setPersonalFactor(String(editingCat.personalFactor ?? 1.0));
      setFormulaSystem(editingCat.formulaSystem);
      setLactationKittenCount(String(editingCat.lactationKittenCount ?? 3));
      setLactationWeek(String(editingCat.lactationWeek ?? 3));
      setOptions({ ...DEFAULT_OPTIONS, ...editingCat.options });
      setNotes(editingCat.notes);
      setInitialWeightKg('');
    } else {
      setName('');
      setBreed('');
      setAvatarColor(
        CAT_AVATAR_COLORS[Math.floor(Math.random() * CAT_AVATAR_COLORS.length)]
      );
      setGender('unknown');
      setBirthday('2025-06-01');
      setIsNeutered(false);
      setNeuteredDate('');
      setActivityLevel('normal');
      setGoal('auto');
      setBcsScore(5);
      setIdealWeightKg('');
      setPersonalFactor('1.0');
      setFormulaSystem('wsava');
      setLactationKittenCount('3');
      setLactationWeek('3');
      setOptions({ ...DEFAULT_OPTIONS });
      setNotes('');
      setInitialWeightKg('');
    }
  }, [open, editingCat]);

  if (!open) return null;

  const liveAge = birthday ? calculateCatAge(birthday) : null;
  const refWeight = editingCat
    ? getLatestWeightForCat(editingCat.id)?.weightKg
    : parseFloat(initialWeightKg) || undefined;
  const adultRangeHint =
    liveAge && refWeight
      ? estimateExpectedAdultRange(
          refWeight,
          liveAge.exactMonths,
          options.largeLateMaturingBreed
        )
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const now = new Date().toISOString();
    const cat: CatProfile = {
      id: editingCat?.id ?? createId('cat'),
      name: name.trim(),
      breed: breed.trim() || '中华田园猫',
      avatarColor,
      gender,
      birthday,
      isNeutered,
      neuteredDate: isNeutered && neuteredDate ? neuteredDate : undefined,
      activityLevel,
      goal,
      bcsScore,
      idealWeightKg: idealWeightKg ? parseFloat(idealWeightKg) : undefined,
      personalFactor: options.enablePersonalFactor
        ? Math.max(0.7, Math.min(1.4, parseFloat(personalFactor) || 1.0))
        : 1.0,
      formulaSystem,
      lactationKittenCount: parseInt(lactationKittenCount, 10) || 3,
      lactationWeek: parseInt(lactationWeek, 10) || 3,
      options,
      notes: notes.trim(),
      createdAt: editingCat?.createdAt ?? now,
      updatedAt: now,
    };

    const initW = initialWeightKg ? parseFloat(initialWeightKg) : undefined;
    await saveCat(cat, initW && initW > 0 ? initW : undefined);
    onClose();
  };

  const toggleOption = (key: keyof typeof DEFAULT_OPTIONS) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const inputCls =
    'w-full rounded-xl border border-[#E5DDD3] bg-white px-3 py-2 text-sm text-[#2C241E] focus:border-[#D97736] focus:outline-none dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]';

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4 backdrop-blur-xs">
        <form
          onSubmit={handleSubmit}
          className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-transparent bg-white shadow-2xl dark:border-[#322C27] dark:bg-[#1E1B18]"
        >
          <div className="flex items-center justify-between border-b border-[#EFECE6] px-5 py-4 dark:border-[#2E2924]">
            <h3 className="text-lg font-bold text-[#2C241E] dark:text-[#F3EDE6]">
              {editingCat ? `编辑档案 · ${editingCat.name}` : '添加新猫咪档案'}
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#7D6E63] hover:bg-[#F5F1EB] dark:text-[#A3968B] dark:hover:bg-[#2B2622]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-5 overflow-y-auto p-5">
            {/* 基础信息 */}
            <section className="space-y-3.5">
              <h4 className="text-xs font-bold tracking-wider text-[#9A8B7E] uppercase dark:text-[#8E8278]">
                基础档案信息
              </h4>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    猫咪姓名 *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="如：年糕、布丁"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    品种 / 花色
                  </label>
                  <input
                    type="text"
                    value={breed}
                    onChange={(e) => setBreed(e.target.value)}
                    placeholder="如：橘猫、美短、布偶"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    <span>出生日期 *</span>
                    {liveAge && (
                      <span className="font-semibold text-[#D97736] dark:text-[#F09A58]">
                        当前：{liveAge.formatted}
                      </span>
                    )}
                  </label>
                  <input
                    type="date"
                    required
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    性别
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['male', '公猫'],
                        ['female', '母猫'],
                        ['unknown', '保密'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        type="button"
                        key={val}
                        onClick={() => setGender(val)}
                        className={`rounded-xl border py-2 text-xs font-medium transition ${
                          gender === val
                            ? 'border-[#D97736] bg-[#FFF5EC] text-[#B85A1F] dark:border-[#E88846] dark:bg-[#312319] dark:text-[#F09A58]'
                            : 'border-[#E5DDD3] text-[#6E6055] hover:bg-[#FAF7F2] dark:border-[#3D352E] dark:text-[#ADA095] dark:hover:bg-[#26221E]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {!editingCat && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    当前体重（kg，选填：填写后将自动创建首条称重记录）
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    max="25"
                    value={initialWeightKg}
                    onChange={(e) => setInitialWeightKg(e.target.value)}
                    placeholder="如：3.85"
                    className={`${inputCls} tabular-nums sm:w-48`}
                  />
                </div>
              )}

              {/* 绝育、活跃度、计算体系 */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div className="rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3 dark:border-[#302A25] dark:bg-[#24201C]">
                  <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                    <span>是否已绝育</span>
                    <input
                      type="checkbox"
                      checked={isNeutered}
                      onChange={(e) => setIsNeutered(e.target.checked)}
                      className="h-4 w-4 accent-[#D97736]"
                    />
                  </label>
                  {isNeutered && (
                    <input
                      type="date"
                      value={neuteredDate}
                      onChange={(e) => setNeuteredDate(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-[#E5DDD3] bg-white px-2 py-1 text-xs text-[#2C241E] focus:border-[#D97736] focus:outline-none dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                      title="绝育日期（选填）"
                    />
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    日常活跃度
                  </label>
                  <select
                    value={activityLevel}
                    onChange={(e) =>
                      setActivityLevel(e.target.value as ActivityLevel)
                    }
                    className={inputCls}
                  >
                    <option value="low">偏静 / 宅猫易胖</option>
                    <option value="normal">正常室内活跃</option>
                    <option value="high">高活跃 / 跑酷达人</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                    营养计算标准
                  </label>
                  <select
                    value={formulaSystem}
                    onChange={(e) =>
                      setFormulaSystem(e.target.value as FormulaSystem)
                    }
                    className={inputCls}
                  >
                    <option value="wsava">WSAVA / AAHA（临床默认）</option>
                    <option value="fediaf">NRC 2006 / FEDIAF（科研）</option>
                  </select>
                </div>
              </div>

              {/* 识别色 */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                  卡片与图表主题识别色
                </label>
                <div className="flex flex-wrap gap-2">
                  {CAT_AVATAR_COLORS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setAvatarColor(c)}
                      className={`h-7 w-7 rounded-full transition ${
                        avatarColor === c
                          ? 'scale-110 ring-2 ring-[#2C241E] ring-offset-2 dark:ring-[#F3EDE6] dark:ring-offset-[#1E1B18]'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`选择颜色 ${c}`}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* 可勾选的通用特殊优化模块 */}
            <section className="space-y-2.5 border-t border-[#EFECE6] pt-4 dark:border-[#2E2924]">
              <div>
                <h4 className="text-xs font-bold tracking-wider text-[#9A8B7E] uppercase dark:text-[#8E8278]">
                  特殊情况优化（按需勾选，通用可配置）
                </h4>
                <p className="mt-0.5 text-xs text-[#8C7B6E] dark:text-[#9E9287]">
                  默认保持简洁标准计算；仅在符合对应场景时勾选开启
                </p>
              </div>

              {/* 1. 幼猫平滑插值 */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3 dark:border-[#302A25] dark:bg-[#24201C]">
                <input
                  type="checkbox"
                  checked={options.useSmoothKittenCurve}
                  onChange={() => toggleOption('useSmoothKittenCurve')}
                  className="mt-0.5 h-4 w-4 accent-[#D97736]"
                />
                <div className="text-xs">
                  <div className="font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                    幼猫月龄平滑插值曲线（推荐开启）
                  </div>
                  <p className="mt-0.5 text-[#7D6E63] dark:text-[#A3968B]">
                    在幼猫生长期按精确月龄连续过渡系数 K，避免满 4/8/12
                    月龄当天克重断崖式跳变；取消勾选则使用传统阶梯分段。
                  </p>
                </div>
              </label>

              {/* 2. 大型晚熟品种 */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3 dark:border-[#302A25] dark:bg-[#24201C]">
                <input
                  type="checkbox"
                  checked={options.largeLateMaturingBreed}
                  onChange={() => toggleOption('largeLateMaturingBreed')}
                  className="mt-0.5 h-4 w-4 accent-[#D97736]"
                />
                <div className="text-xs">
                  <div className="font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                    大型晚熟品种优化（如缅因、布偶、挪威森林）
                  </div>
                  <p className="mt-0.5 text-[#7D6E63] dark:text-[#A3968B]">
                    幼猫高能量生长期自动延长至 18 月龄再平滑过渡至成年标准。
                  </p>
                </div>
              </label>

              {/* 3. 体况管理模式 BCS */}
              <div className="rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3 dark:border-[#302A25] dark:bg-[#24201C]">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={options.enableBcsManagement}
                    onChange={() => toggleOption('enableBcsManagement')}
                    className="mt-0.5 h-4 w-4 accent-[#D97736]"
                  />
                  <div className="text-xs">
                    <div className="font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                      体况管理模式（BCS 9 分制校准 & 减重/增重管理）
                    </div>
                    <p className="mt-0.5 text-[#7D6E63] dark:text-[#A3968B]">
                      超重猫（BCS ≥ 6）自动按理想体重计算 RER，并启用防脂肪肝安全红线监测。
                    </p>
                  </div>
                </label>

                {options.enableBcsManagement && (
                  <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#EFECE6] pt-3 dark:border-[#322C27] sm:grid-cols-3">
                    <div>
                      <label className="mb-1 flex items-center justify-between text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                        <span>体况 BCS ({bcsScore}/9)</span>
                        <button
                          type="button"
                          onClick={() => setBcsGuideOpen(true)}
                          className="flex items-center gap-0.5 text-[#D97736] hover:underline dark:text-[#F09A58]"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          图解
                        </button>
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={9}
                        value={bcsScore}
                        onChange={(e) => setBcsScore(Number(e.target.value))}
                        className="w-full accent-[#D97736]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                        体重管理目标
                      </label>
                      <select
                        value={goal}
                        onChange={(e) => setGoal(e.target.value as FeedingGoal)}
                        className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                      >
                        <option value="auto">自动匹配</option>
                        <option value="maintain">维持当前体重</option>
                        <option value="lose">安全减重（0.8×RER）</option>
                        <option value="gain">偏瘦增重（1.3×RER）</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                        目标理想体重 (kg)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        max="15"
                        placeholder="留空按BCS自动估算"
                        value={idealWeightKg}
                        onChange={(e) => setIdealWeightKg(e.target.value)}
                        className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs tabular-nums dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 4. 高龄消化率补偿 */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3 dark:border-[#302A25] dark:bg-[#24201C]">
                <input
                  type="checkbox"
                  checked={options.enableSeniorDigestibilityBoost}
                  onChange={() => toggleOption('enableSeniorDigestibilityBoost')}
                  className="mt-0.5 h-4 w-4 accent-[#D97736]"
                />
                <div className="text-xs">
                  <div className="font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                    高龄消化率补偿（＞11 岁老年猫适用）
                  </div>
                  <p className="mt-0.5 text-[#7D6E63] dark:text-[#A3968B]">
                    依据 AAHA 指南：11 岁以上猫咪脂肪/蛋白消化吸收率下降，适度上浮系数以预防老年肌少症。
                  </p>
                </div>
              </label>

              {/* 5. 孕产期模式（未绝育母猫） */}
              {!isNeutered && gender === 'female' && (
                <div className="rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3 dark:border-[#302A25] dark:bg-[#24201C]">
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={options.enableReproductiveMode}
                      onChange={() => toggleOption('enableReproductiveMode')}
                      className="mt-0.5 h-4 w-4 accent-[#D97736]"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                        孕产期特殊营养模式（妊娠 / 哺乳）
                      </div>
                      <p className="mt-0.5 text-[#7D6E63] dark:text-[#A3968B]">
                        按妊娠期或哺乳期（仔猫数 + 哺乳周龄）切换高能计算公式。
                      </p>
                    </div>
                  </label>

                  {options.enableReproductiveMode && (
                    <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#EFECE6] pt-3 dark:border-[#322C27] sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                          阶段
                        </label>
                        <select
                          value={
                            goal === 'gestation' || goal === 'lactation'
                              ? goal
                              : 'gestation'
                          }
                          onChange={(e) =>
                            setGoal(e.target.value as FeedingGoal)
                          }
                          className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                        >
                          <option value="gestation">妊娠期</option>
                          <option value="lactation">哺乳期</option>
                        </select>
                      </div>
                      {goal === 'lactation' && (
                        <>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                              仔猫数量（只）
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={lactationKittenCount}
                              onChange={(e) =>
                                setLactationKittenCount(e.target.value)
                              }
                              className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                              哺乳第几周 (1-7)
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={7}
                              value={lactationWeek}
                              onChange={(e) => setLactationWeek(e.target.value)}
                              className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 6. 个体代谢微调开关 */}
              <div className="rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3 dark:border-[#302A25] dark:bg-[#24201C]">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={options.enablePersonalFactor}
                    onChange={() => toggleOption('enablePersonalFactor')}
                    className="mt-0.5 h-4 w-4 accent-[#D97736]"
                  />
                  <div className="text-xs">
                    <div className="font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                      个体代谢微调系数（长期称重后精细校准）
                    </div>
                    <p className="mt-0.5 text-[#7D6E63] dark:text-[#A3968B]">
                      连续 2–4 周称重若发现按标准喂仍发胖或偏瘦，可在 0.75–1.30
                      间个性化微调（默认 1.00）。
                    </p>
                  </div>
                </label>

                {options.enablePersonalFactor && (
                  <div className="mt-3 flex items-center gap-3 border-t border-[#EFECE6] pt-3 dark:border-[#322C27]">
                    <input
                      type="range"
                      min={0.75}
                      max={1.3}
                      step={0.05}
                      value={parseFloat(personalFactor) || 1}
                      onChange={(e) => setPersonalFactor(e.target.value)}
                      className="flex-1 accent-[#D97736]"
                    />
                    <span className="w-16 rounded-lg bg-white px-2 py-1 text-center text-sm font-bold tabular-nums text-[#D97736] ring-1 ring-[#E5DDD3] dark:bg-[#171411] dark:text-[#F09A58] dark:ring-[#3D352E]">
                      ×{Number(personalFactor).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>

              {/* 幼猫预期成年体重（优化文案与动态参考区间提示） */}
              {liveAge && liveAge.exactMonths < 18 && !options.enableBcsManagement && (
                <div className="rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3 dark:border-[#302A25] dark:bg-[#24201C]">
                  <label className="mb-1 block text-xs font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                    预期成年体重（kg，选填 · 仅 NRC / FEDIAF 幼猫公式使用）
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="2"
                    max="12"
                    placeholder="可留空（WSAVA 默认算法不受影响）"
                    value={idealWeightKg}
                    onChange={(e) => setIdealWeightKg(e.target.value)}
                    className="w-full rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#2C241E] dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6] sm:w-64"
                  />
                  <div className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#7D6E63] dark:text-[#9E9287]">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97736] dark:text-[#F09A58]" />
                    <div>
                      默认 <strong>WSAVA</strong> 算法完全不依赖此项，留空无任何影响。
                      若切换至 NRC/FEDIAF 体系且留空，将使用工程参考值（常规 4.2kg / 大型猫 6.5kg）；不同品种与公母差异大，可参考父母平均体重或“4月龄体重×2”。
                      {adultRangeHint && (
                        <div className="mt-1 font-medium text-[#B85A1F] dark:text-[#F09A58]">
                          按当前体重（{refWeight}kg）与月龄经验推算，成年参考区间约：
                          {adultRangeHint[0]} – {adultRangeHint[1]} kg（仅供参考）
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-[#52463D] dark:text-[#CFC3B8]">
                  健康与性格备注
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="如：容易软便、对鸡肉过敏、偏爱吃冻干等"
                  className="w-full rounded-xl border border-[#E5DDD3] bg-white px-3 py-2 text-xs text-[#2C241E] focus:border-[#D97736] focus:outline-none dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                />
              </div>
            </section>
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
              保存猫咪档案
            </button>
          </div>
        </form>
      </div>

      <BcsGuideModal
        open={bcsGuideOpen}
        currentScore={bcsScore}
        onSelect={(s) => setBcsScore(s)}
        onClose={() => setBcsGuideOpen(false)}
      />
    </>
  );
};
