import type {
  CatProfile,
  FeedingPlan,
  FoodItem,
  FormulaSystem,
  WeightRecord,
} from '../../types/models';
import { calculateCatAge, type CatAgeInfo, getTodayISO } from './age';
import { KJ_PER_KCAL, kcalToKj, kjToKcal, round1, round2 } from './units';

export interface SafetyAlert {
  level: 'info' | 'warning' | 'danger';
  code: string;
  title: string;
  detail: string;
}

export interface AutoFeederRecommendation {
  portionGrams: number;
  exactPortions: number;
  recommendedPortions: number;
  actualGrams: number;
  dailyDeltaGrams: number;
  dailyDeltaPct: number;
  mealsPerDay: number;
  mealDistribution: number[];
  alternateDayPlan?: {
    dayAPortions: number;
    dayBPortions: number;
    averageGrams: number;
    averageDeltaGrams: number;
  };
  floorProtected: boolean;
}

export interface CalculationStep {
  label: string;
  formula: string;
  result: string;
  note?: string;
}

export interface DailyFeedingCalculation {
  catId: string;
  dateISO: string;
  age: CatAgeInfo;
  formulaSystem: FormulaSystem;
  stageCode: string;
  stageLabel: string;
  currentWeightKg: number;
  basisWeightKg: number;
  basisWeightReason: string;
  estimatedIdealWeightKg: number;
  rerKcal: number;
  rerKj: number;
  factorK: number;
  personalFactorApplied: number;
  derKcal: number;
  derKj: number;
  /** 双体系对照，用于显示推荐范围区间 */
  wsavaDerKj: number;
  fediafDerKj: number;
  recommendedRangeGrams: [number, number];
  /** 能量分配 */
  treatReservedKj: number;
  secondaryFoodKj: number;
  primaryFoodKj: number;
  /** 每日喂食克重 */
  primaryFoodGrams: number;
  secondaryFoodGrams: number;
  totalFoodGrams: number;
  /** 每餐克重（手称参考） */
  gramsPerMeal: number;
  /** 自动喂食器按份出粮方案（若启用） */
  feederPlan?: AutoFeederRecommendation;
  /** 透明计算链路 */
  steps: CalculationStep[];
  /** 安全与临床提示 */
  alerts: SafetyAlert[];
}

export interface TransitionDayRow {
  day: number;
  oldPct: number;
  newPct: number;
  oldGrams: number;
  newGrams: number;
  totalGrams: number;
}

export const BCS_GUIDE = [
  { score: 1, title: '极度消瘦', desc: '肋骨、腰椎、骨盆清晰可见，几乎无体脂，肌肉明显流失。' },
  { score: 2, title: '严重偏瘦', desc: '肋骨清晰可见且易摸到，腰部极度内收，腹部严重凹陷。' },
  { score: 3, title: '偏瘦', desc: '肋骨极易摸到且脂肪覆盖很少，腰部明显，腹部脂肪垫缺失。' },
  { score: 4, title: '理想偏瘦', desc: '肋骨易摸到且有薄层脂肪，俯视可见明显腰线，腹部极少脂肪。' },
  { score: 5, title: '理想体型（标准）', desc: '体型匀称，肋骨可轻松摸到且有薄脂肪覆盖，俯视有柔和腰线，腹部有少量脂肪垫。' },
  { score: 6, title: '轻度超重 (+10%)', desc: '需轻压才摸到肋骨，腰线变淡，腹部脂肪垫略明显。' },
  { score: 7, title: '超重 (+20%)', desc: '肋骨较难摸到（覆盖中等脂肪），腰线基本消失，腹部明显圆润。' },
  { score: 8, title: '肥胖 (+30%)', desc: '厚脂肪覆盖导致肋骨很难摸到，无腰线，腹部显著下垂圆鼓。' },
  { score: 9, title: '重度肥胖 (+40%+)', desc: '厚重脂肪层覆盖肋骨、脊柱及颜面四肢，腹部严重下垂。' },
] as const;

/**
 * WSAVA/Purina 9 分制 BCS 估算理想体重（每高于 5 分约超重 10%，每低于 5 分约偏轻 8%）
 */
export function estimateIdealWeightFromBcs(
  currentWeightKg: number,
  bcsScore: number
): number {
  const clampedBcs = Math.max(1, Math.min(9, Math.round(bcsScore)));
  if (clampedBcs === 5 || clampedBcs === 4) {
    return round2(currentWeightKg);
  }
  if (clampedBcs > 5) {
    return round2(currentWeightKg / (1 + 0.1 * (clampedBcs - 5)));
  }
  return round2(currentWeightKg / (1 - 0.08 * (5 - clampedBcs)));
}

/**
 * RER 基础静息能量需求 (kcal/day) = 70 * BW^0.75
 */
export function calculateRerKcal(weightKg: number): number {
  const safeWeight = Math.max(0.1, weightKg);
  return 70 * Math.pow(safeWeight, 0.75);
}

export function calculateRerKj(weightKg: number): number {
  return kcalToKj(calculateRerKcal(weightKg));
}

/**
 * 线性分段插值工具
 */
function interpolatePiecewise(
  x: number,
  points: ReadonlyArray<readonly [number, number]>
): number {
  if (x <= points[0][0]) return points[0][1];
  const last = points[points.length - 1];
  if (x >= last[0]) return last[1];

  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (x >= x0 && x <= x1) {
      const t = (x - x0) / (x1 - x0);
      return y0 + t * (y1 - y0);
    }
  }
  return last[1];
}

interface WsavaFactorResult {
  factorK: number;
  stageCode: string;
  stageLabel: string;
  reason: string;
  isKitten: boolean;
}

/**
 * 根据猫咪档案与实时精准年龄确定 WSAVA / AAHA 生命阶段系数 K
 */
export function determineWsavaFactor(
  cat: CatProfile,
  age: CatAgeInfo
): WsavaFactorResult {
  const adultAgeMonths = cat.options.largeLateMaturingBreed ? 18 : 12;

  // 1. 孕产期优先（仅未绝育母猫勾选开启后生效）
  if (
    cat.options.enableReproductiveMode &&
    !cat.isNeutered &&
    cat.gender === 'female'
  ) {
    if (cat.goal === 'gestation') {
      return {
        factorK: 1.8,
        stageCode: 'gestation',
        stageLabel: '妊娠期母猫',
        reason: '孕期能量需求递增，临床常用 1.6–2.0×RER（默认取 1.8）',
        isKitten: false,
      };
    }
    if (cat.goal === 'lactation') {
      const kittens = Math.max(1, cat.lactationKittenCount ?? 3);
      const factor = Math.min(6.0, Math.max(2.0, 1.8 + kittens * 0.55));
      return {
        factorK: round2(factor),
        stageCode: 'lactation',
        stageLabel: `哺乳期母猫（${kittens}仔）`,
        reason: `哺乳期高能耗阶段，按 ${kittens} 只仔猫推算约 ${round2(factor)}×RER（高峰期建议自由采食）`,
        isKitten: false,
      };
    }
  }

  // 2. 体况管理模式：减重或增重目标（成猫或明确启用）
  if (cat.options.enableBcsManagement && age.exactMonths >= adultAgeMonths) {
    if (cat.goal === 'lose') {
      return {
        factorK: 0.8,
        stageCode: 'weight_loss',
        stageLabel: '减重管理期',
        reason: 'WSAVA 减重标准：按理想体重计算 0.8×RER，兼顾安全减脂与防脂肪肝',
        isKitten: false,
      };
    }
    if (cat.goal === 'gain') {
      return {
        factorK: 1.3,
        stageCode: 'weight_gain',
        stageLabel: '增重恢复期',
        reason: '偏瘦恢复标准：按目标理想体重计算 1.3×RER',
        isKitten: false,
      };
    }
  }

  // 3. 幼猫生长期
  if (age.exactMonths < adultAgeMonths) {
    // 归一化到 12 月龄标准进度（大型晚熟品种按 18 月龄等比拉伸）
    const normalizedMonths = (age.exactMonths / adultAgeMonths) * 12;

    if (cat.options.useSmoothKittenCurve) {
      // 平滑插值曲线：避免 4/8/12 月龄阶梯跳变
      const intactPoints: ReadonlyArray<readonly [number, number]> = [
        [0, 2.5],
        [3.5, 2.5],
        [6, 2.0],
        [9, 1.6],
        [12, 1.4],
      ];
      const neuteredPoints: ReadonlyArray<readonly [number, number]> = [
        [0, 2.2],
        [3.5, 2.15],
        [6, 1.75],
        [9, 1.4],
        [12, 1.2],
      ];

      const factorK = round2(
        interpolatePiecewise(
          normalizedMonths,
          cat.isNeutered ? neuteredPoints : intactPoints
        )
      );

      const phaseDesc =
        normalizedMonths < 4
          ? '幼猫快速生长期'
          : normalizedMonths < 8
            ? '幼猫中期生长'
            : '幼猫后期生长';

      const stageLabel = cat.isNeutered
        ? `${phaseDesc}（已绝育）`
        : `${phaseDesc}（未绝育）`;

      return {
        factorK,
        stageCode: cat.isNeutered ? 'kitten_neutered' : 'kitten_intact',
        stageLabel,
        reason: cat.options.largeLateMaturingBreed
          ? `大型晚熟品种（生长期至18月龄）按精确月龄平滑插值${cat.isNeutered ? '（含绝育下调）' : ''}`
          : `按精确月龄（${round1(age.exactMonths)}月）平滑插值${cat.isNeutered ? '（已绝育防发胖修正）' : ''}`,
        isKitten: true,
      };
    } else {
      // 传统 WSAVA 阶梯分段模式
      if (normalizedMonths < 4) {
        return {
          factorK: cat.isNeutered ? 2.1 : 2.5,
          stageCode: 'kitten_early',
          stageLabel: cat.isNeutered ? '幼猫早期（已绝育）' : '幼猫快速生长期',
          reason: '0–4 月龄高速生长期标准阶梯系数',
          isKitten: true,
        };
      }
      if (normalizedMonths < 8) {
        return {
          factorK: cat.isNeutered ? 1.7 : 2.0,
          stageCode: 'kitten_mid',
          stageLabel: cat.isNeutered ? '幼猫中期（已绝育）' : '幼猫中期生长',
          reason: '4–8 月龄生长期阶梯系数',
          isKitten: true,
        };
      }
      return {
        factorK: cat.isNeutered ? 1.4 : 1.6,
        stageCode: 'kitten_late',
        stageLabel: cat.isNeutered ? '幼猫后期（已绝育）' : '幼猫后期生长',
        reason: '8–12 月龄生长后期阶梯系数',
        isKitten: true,
      };
    }
  }

  // 4. 高龄老年猫 (> 11 岁)
  if (age.exactYears >= 11) {
    if (cat.options.enableSeniorDigestibilityBoost) {
      const base = cat.activityLevel === 'low' ? 1.2 : 1.3;
      return {
        factorK: base,
        stageCode: 'senior_advanced_boosted',
        stageLabel: '高龄老年期（消化率补偿）',
        reason:
          'AAHA 临床共识：11 岁以上猫咪脂肪/蛋白消化率下降，适度上浮系数以预防肌少症',
        isKitten: false,
      };
    }
    return {
      factorK: 1.1,
      stageCode: 'senior_advanced',
      stageLabel: '高龄老年期（常规）',
      reason: '11 岁以上基础维持系数（建议视体型勾选“高龄消化率补偿”）',
      isKitten: false,
    };
  }

  // 5. 初老/成熟猫 (7 - 11 岁)
  if (age.exactYears >= 7) {
    let factor = cat.isNeutered ? 1.1 : 1.3;
    if (cat.activityLevel === 'low') factor -= 0.1;
    if (cat.activityLevel === 'high') factor += 0.1;
    factor = round2(Math.max(1.0, factor));
    return {
      factorK: factor,
      stageCode: 'mature_adult',
      stageLabel: cat.isNeutered ? '初老/成熟期（已绝育）' : '初老/成熟期（未绝育）',
      reason: '7–11 岁代谢趋缓阶段，需防范中年发福',
      isKitten: false,
    };
  }

  // 6. 成年猫 (1 - 7 岁)
  if (cat.isNeutered) {
    const map = { low: 1.0, normal: 1.2, high: 1.35 } as const;
    const factor = map[cat.activityLevel];
    const actText =
      cat.activityLevel === 'low'
        ? '低活跃/易胖'
        : cat.activityLevel === 'high'
          ? '高活跃'
          : '常规室内';
    return {
      factorK: factor,
      stageCode: 'adult_neutered',
      stageLabel: `成年已绝育（${actText}）`,
      reason: `WSAVA 成年已绝育猫标准系数（${actText}：${factor}×RER）`,
      isKitten: false,
    };
  } else {
    const map = { low: 1.3, normal: 1.4, high: 1.6 } as const;
    const factor = map[cat.activityLevel];
    const actText =
      cat.activityLevel === 'low'
        ? '室内偏静'
        : cat.activityLevel === 'high'
          ? '高活跃'
          : '常规';
    return {
      factorK: factor,
      stageCode: 'adult_intact',
      stageLabel: `成年未绝育（${actText}）`,
      reason: `WSAVA 成年未绝育猫标准系数（${actText}：${factor}×RER）`,
      isKitten: false,
    };
  }
}

/**
 * NRC 2006 / FEDIAF 科研体系计算 DER (kcal/day)
 * - 成年室内已绝育：75 * BW^0.67
 * - 成年活跃/未绝育：100 * BW^0.67
 * - 幼猫动态生长：100 * BW^0.67 * 6.7 * (exp(-0.189 * p) - 0.66), p = BW / BW_adult
 * - 妊娠：140 * BW^0.67
 * - 哺乳：100 * BW^0.67 + C * BW * L
 */
export function calculateFediafDerKcal(
  cat: CatProfile,
  age: CatAgeInfo,
  basisWeightKg: number
): { derKcal: number; formulaText: string; effectiveMultiplier: number } {
  const safeW = Math.max(0.1, basisWeightKg);
  const bw067 = Math.pow(safeW, 0.67);
  const adultAgeMonths = cat.options.largeLateMaturingBreed ? 18 : 12;

  if (
    cat.options.enableReproductiveMode &&
    !cat.isNeutered &&
    cat.gender === 'female'
  ) {
    if (cat.goal === 'gestation') {
      const derKcal = 140 * bw067;
      return {
        derKcal,
        formulaText: `140 × ${round2(safeW)}^0.67`,
        effectiveMultiplier: round2(derKcal / calculateRerKcal(safeW)),
      };
    }
    if (cat.goal === 'lactation') {
      const kittens = Math.max(1, cat.lactationKittenCount ?? 3);
      const week = Math.max(1, Math.min(7, cat.lactationWeek ?? 3));
      const weekFactors = [0.9, 0.9, 1.2, 1.2, 1.1, 1.0, 0.8];
      const L = weekFactors[week - 1];
      const C = kittens < 3 ? 18 : kittens <= 4 ? 60 : 70;
      const derKcal = 100 * bw067 + C * safeW * L;
      return {
        derKcal,
        formulaText: `100 × ${round2(safeW)}^0.67 + ${C} × ${round2(safeW)} × ${L}`,
        effectiveMultiplier: round2(derKcal / calculateRerKcal(safeW)),
      };
    }
  }

  // 幼猫生长期（NRC 2006 / FEDIAF 指数生长公式）
  if (age.exactMonths < adultAgeMonths) {
    const defaultExpectedAdult = cat.options.largeLateMaturingBreed ? 6.5 : 4.2;
    const expectedAdult = Math.max(
      safeW * 1.05,
      cat.idealWeightKg && cat.idealWeightKg > safeW
        ? cat.idealWeightKg
        : defaultExpectedAdult
    );
    const p = Math.min(1.0, safeW / expectedAdult);
    const growthTerm = Math.max(1.0, 6.7 * (Math.exp(-0.189 * p) - 0.66));
    let derKcal = 100 * bw067 * growthTerm;
    let suffix = '';
    if (cat.isNeutered) {
      derKcal *= 0.85;
      suffix = ' × 0.85(已绝育修正)';
    }
    return {
      derKcal,
      formulaText: `100 × ${round2(safeW)}^0.67 × 6.7 × (e^(-0.189×${round2(p)}) - 0.66)${suffix}`,
      effectiveMultiplier: round2(derKcal / calculateRerKcal(safeW)),
    };
  }

  // 减重期按 FEDIAF 也需受限于 0.8*RER 安全线
  if (cat.options.enableBcsManagement && cat.goal === 'lose') {
    const derKcal = 0.8 * calculateRerKcal(safeW);
    return {
      derKcal,
      formulaText: `0.8 × RER(${round2(safeW)} kg 理想体重)`,
      effectiveMultiplier: 0.8,
    };
  }

  // 成年猫
  let coeff = cat.isNeutered ? 75 : 100;
  if (cat.isNeutered && cat.activityLevel === 'high') coeff = 90;
  if (!cat.isNeutered && cat.activityLevel === 'low') coeff = 85;
  if (age.exactYears >= 11 && cat.options.enableSeniorDigestibilityBoost) {
    coeff = Math.max(coeff, 90);
  }

  const derKcal = coeff * bw067;
  return {
    derKcal,
    formulaText: `${coeff} × ${round2(safeW)}^0.67`,
    effectiveMultiplier: round2(derKcal / calculateRerKcal(safeW)),
  };
}

/**
 * 自动喂食器按份出粮智能排餐算法
 */
export function calculateAutoFeederPlan(
  targetGrams: number,
  portionGrams: number,
  mealsPerDay: number,
  minSafeGrams?: number
): AutoFeederRecommendation {
  const safePortion = Math.max(1, portionGrams);
  const safeMeals = Math.max(1, Math.min(8, Math.round(mealsPerDay)));
  const exactPortions = Math.max(0, targetGrams / safePortion);

  let recommendedPortions = Math.max(
    targetGrams > 0 ? 1 : 0,
    Math.round(exactPortions)
  );
  let floorProtected = false;

  // 防脂肪肝底线保护：如果减重期向下凑整后低于最低安全克重，则向上进 1 份
  if (
    minSafeGrams !== undefined &&
    recommendedPortions * safePortion < minSafeGrams &&
    Math.ceil(minSafeGrams / safePortion) > recommendedPortions
  ) {
    recommendedPortions = Math.ceil(minSafeGrams / safePortion);
    floorProtected = true;
  }

  const actualGrams = round1(recommendedPortions * safePortion);
  const dailyDeltaGrams = round1(actualGrams - targetGrams);
  const dailyDeltaPct =
    targetGrams > 0 ? round1((dailyDeltaGrams / targetGrams) * 100) : 0;

  // 分配到各餐：优先在早晚（第 1 餐和倒数第 1/2 餐）分配多出来的余份，契合猫咪晨昏节律
  const basePerMeal = Math.floor(recommendedPortions / safeMeals);
  const remainder = recommendedPortions % safeMeals;
  const mealDistribution = Array.from({ length: safeMeals }, () => basePerMeal);

  if (remainder > 0) {
    const priorityOrder: number[] = [];
    if (safeMeals === 1) {
      priorityOrder.push(0);
    } else if (safeMeals === 2) {
      priorityOrder.push(0, 1);
    } else if (safeMeals === 3) {
      priorityOrder.push(0, 2, 1);
    } else if (safeMeals === 4) {
      // 早、晚、夜、午
      priorityOrder.push(0, 2, 3, 1);
    } else {
      for (let i = 0; i < safeMeals; i++) priorityOrder.push(i);
    }
    for (let i = 0; i < remainder; i++) {
      mealDistribution[priorityOrder[i % priorityOrder.length]] += 1;
    }
  }

  // 当小数部分处于 0.30 ~ 0.70 之间时，提供两日交替平滑建议（大幅降低长期误差）
  const fractional = exactPortions - Math.floor(exactPortions);
  let alternateDayPlan: AutoFeederRecommendation['alternateDayPlan'];
  if (
    exactPortions >= 1 &&
    fractional >= 0.3 &&
    fractional <= 0.7 &&
    !floorProtected
  ) {
    const dayAPortions = Math.floor(exactPortions);
    const dayBPortions = Math.ceil(exactPortions);
    const averageGrams = round1(((dayAPortions + dayBPortions) / 2) * safePortion);
    alternateDayPlan = {
      dayAPortions,
      dayBPortions,
      averageGrams,
      averageDeltaGrams: round1(averageGrams - targetGrams),
    };
  }

  return {
    portionGrams: safePortion,
    exactPortions: round2(exactPortions),
    recommendedPortions,
    actualGrams,
    dailyDeltaGrams,
    dailyDeltaPct,
    mealsPerDay: safeMeals,
    mealDistribution,
    alternateDayPlan,
    floorProtected,
  };
}

/**
 * 评估历史体重记录中的减重速率风险（防猫咪脂肪肝）
 */
export function evaluateWeightTrendWarnings(
  records: WeightRecord[]
): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];
  if (records.length < 2) return alerts;

  const sorted = [...records].sort((a, b) =>
    a.recordedDate.localeCompare(b.recordedDate)
  );
  const prev = sorted[sorted.length - 2];
  const latest = sorted[sorted.length - 1];

  const daysDiff = Math.max(
    1,
    Math.round(
      (new Date(latest.recordedDate).getTime() -
        new Date(prev.recordedDate).getTime()) /
        86400000
    )
  );

  if (latest.weightKg < prev.weightKg && daysDiff <= 45) {
    const lossPct = ((prev.weightKg - latest.weightKg) / prev.weightKg) * 100;
    const weeklyLossPct = (lossPct / daysDiff) * 7;

    if (weeklyLossPct > 2.0) {
      alerts.push({
        level: 'danger',
        code: 'RAPID_WEIGHT_LOSS_DANGER',
        title: '高危提醒：近期减重速率过快（防脂肪肝）',
        detail: `最近 ${daysDiff} 天体重下降 ${round1(lossPct)}%（折合每周 ${round1(weeklyLossPct)}%），已超过安全上限 2%/周。猫咪快速掉秤极易诱发急性脂肪肝，请立即核查进食量或咨询兽医。`,
      });
    } else if (weeklyLossPct > 1.5) {
      alerts.push({
        level: 'warning',
        code: 'RAPID_WEIGHT_LOSS_WARN',
        title: '注意：体重下降略快于安全建议',
        detail: `最近 ${daysDiff} 天折合周降幅 ${round1(weeklyLossPct)}%（兽医安全减重建议为 0.5%–1.5%/周），建议适度上调喂食量。`,
      });
    }
  }

  return alerts;
}

/**
 * 综合计算一只猫在指定日期、指定体重与喂养方案下的每日喂食克重
 */
export function calculateDailyFeeding(params: {
  cat: CatProfile;
  currentWeightKg: number;
  primaryFood: FoodItem;
  secondaryFood?: FoodItem;
  plan: FeedingPlan;
  dateISO?: string;
  bcsOverride?: number;
  recentRecords?: WeightRecord[];
}): DailyFeedingCalculation {
  const {
    cat,
    currentWeightKg,
    primaryFood,
    secondaryFood,
    plan,
    dateISO = getTodayISO(),
    bcsOverride,
    recentRecords = [],
  } = params;

  const safeWeight = Math.max(0.1, currentWeightKg);
  const age = calculateCatAge(cat.birthday, dateISO);
  const effectiveBcs = bcsOverride ?? cat.bcsScore ?? 5;
  const estimatedIdealWeightKg =
    cat.idealWeightKg && cat.idealWeightKg > 0
      ? round2(cat.idealWeightKg)
      : estimateIdealWeightFromBcs(safeWeight, effectiveBcs);

  const adultAgeMonths = cat.options.largeLateMaturingBreed ? 18 : 12;
  const alerts: SafetyAlert[] = [];
  const steps: CalculationStep[] = [];

  // 1. 确定计算基准体重（BCS 管理开启且超重/减重或偏瘦增重时使用理想体重）
  let basisWeightKg = safeWeight;
  let basisWeightReason = '正常体况，直接采用当前实测体重';

  if (cat.options.enableBcsManagement && age.exactMonths >= adultAgeMonths) {
    if (cat.goal === 'lose' || effectiveBcs >= 6) {
      basisWeightKg = Math.min(safeWeight, estimatedIdealWeightKg);
      basisWeightReason = `体况偏胖（BCS ${effectiveBcs}/9），按目标理想体重 ${basisWeightKg} kg 计算以防维持肥胖`;
    } else if (cat.goal === 'gain' || effectiveBcs <= 3) {
      basisWeightKg = Math.max(safeWeight, estimatedIdealWeightKg);
      basisWeightReason = `体况偏瘦（BCS ${effectiveBcs}/9），按目标理想体重 ${basisWeightKg} kg 计算辅助恢复`;
    }
  } else if (!cat.options.enableBcsManagement && effectiveBcs >= 6) {
    alerts.push({
      level: 'info',
      code: 'SUGGEST_BCS_MODE',
      title: '建议开启“体况管理模式”',
      detail: `当前体况评分为 ${effectiveBcs}/9，勾选体况管理后可自动按理想体重计算 RER，避免越喂越胖。`,
    });
  }

  steps.push({
    label: '1. 计算基准体重',
    formula: `当前实测 ${round2(safeWeight)} kg`,
    result: `${round2(basisWeightKg)} kg`,
    note: basisWeightReason,
  });

  // 2. RER 计算
  const rerKcal = calculateRerKcal(basisWeightKg);
  const rerKj = kcalToKj(rerKcal);

  steps.push({
    label: '2. 静息能量需求 (RER)',
    formula: `70 × ${round2(basisWeightKg)}^0.75 × ${KJ_PER_KCAL}`,
    result: `${round1(rerKj)} kJ/天 (${round1(rerKcal)} kcal)`,
  });

  // 3. 双体系 DER 计算
  const wsavaRes = determineWsavaFactor(cat, age);
  const fediafRes = calculateFediafDerKcal(cat, age, basisWeightKg);

  const personalFactorApplied = cat.options.enablePersonalFactor
    ? Math.max(0.7, Math.min(1.4, cat.personalFactor || 1.0))
    : 1.0;

  const wsavaDerKcal = rerKcal * wsavaRes.factorK * personalFactorApplied;
  const wsavaDerKj = kcalToKj(wsavaDerKcal);

  const fediafDerKcal = fediafRes.derKcal * personalFactorApplied;
  const fediafDerKj = kcalToKj(fediafDerKcal);

  const activeDerKcal =
    cat.formulaSystem === 'fediaf' ? fediafDerKcal : wsavaDerKcal;
  const activeDerKj =
    cat.formulaSystem === 'fediaf' ? fediafDerKj : wsavaDerKj;
  const activeFactorK =
    cat.formulaSystem === 'fediaf'
      ? fediafRes.effectiveMultiplier
      : wsavaRes.factorK;

  if (cat.formulaSystem === 'wsava') {
    steps.push({
      label: '3. 生命阶段系数 K（WSAVA/AAHA）',
      formula: `${wsavaRes.stageLabel} → K = ${wsavaRes.factorK}${
        personalFactorApplied !== 1
          ? ` × 个体微调 ${personalFactorApplied}`
          : ''
      }`,
      result: `${round1(activeDerKj)} kJ/天 (${round1(activeDerKcal)} kcal)`,
      note: wsavaRes.reason,
    });
  } else {
    steps.push({
      label: '3. 每日代谢能（NRC 2006 / FEDIAF）',
      formula: `${fediafRes.formulaText}${
        personalFactorApplied !== 1
          ? ` × 个体微调 ${personalFactorApplied}`
          : ''
      }`,
      result: `${round1(activeDerKj)} kJ/天 (${round1(activeDerKcal)} kcal)`,
      note: `等效 WSAVA 系数约 ${activeFactorK}×RER`,
    });
  }

  // 4. 零食与辅粮热量扣减，换算克重
  const treatPct = plan.enableTreatDeduction
    ? Math.max(0, Math.min(20, plan.treatCaloriePct || 0))
    : 0;
  const treatReservedKj = (activeDerKj * treatPct) / 100;
  const netDietKj = Math.max(0, activeDerKj - treatReservedKj);

  const primaryMe = Math.max(1, primaryFood.meKjPer100g);
  let primaryFoodKj = netDietKj;
  let secondaryFoodKj = 0;
  let primaryFoodGrams = 0;
  let secondaryFoodGrams = 0;

  if (plan.mode === 'mixed_wet' && secondaryFood) {
    secondaryFoodGrams = Math.max(0, plan.secondaryFixedGrams || 0);
    secondaryFoodKj = (secondaryFoodGrams * secondaryFood.meKjPer100g) / 100;
    primaryFoodKj = Math.max(0, netDietKj - secondaryFoodKj);
    primaryFoodGrams = (primaryFoodKj / primaryMe) * 100;

    if (secondaryFoodKj > netDietKj) {
      alerts.push({
        level: 'warning',
        code: 'WET_FOOD_EXCEEDS_DER',
        title: '湿粮热量已超过每日所需总能量',
        detail: `当前设定每日辅粮 ${secondaryFoodGrams}g 提供 ${round1(secondaryFoodKj)} kJ，已高于净需求 ${round1(netDietKj)} kJ，请调低湿粮克重。`,
      });
    }
  } else if (plan.mode === 'dual_food' && secondaryFood) {
    const secRatio = Math.max(
      0,
      Math.min(100, plan.dualFoodSecondaryRatioPct || 0)
    ) / 100;
    const priRatio = 1 - secRatio;
    // 按重量比例混喂：weighted ME = priRatio * ME1 + secRatio * ME2
    const blendedMe = Math.max(
      1,
      priRatio * primaryMe + secRatio * secondaryFood.meKjPer100g
    );
    const totalMixedG = (netDietKj / blendedMe) * 100;
    primaryFoodGrams = totalMixedG * priRatio;
    secondaryFoodGrams = totalMixedG * secRatio;
    primaryFoodKj = (primaryFoodGrams * primaryMe) / 100;
    secondaryFoodKj = (secondaryFoodGrams * secondaryFood.meKjPer100g) / 100;
  } else {
    primaryFoodGrams = (netDietKj / primaryMe) * 100;
  }

  const totalFoodGrams = primaryFoodGrams + secondaryFoodGrams;

  steps.push({
    label: '4. 换算每日喂食克重',
    formula:
      treatPct > 0 || secondaryFoodGrams > 0
        ? `净主粮 ${round1(primaryFoodKj)} kJ ÷ ${round1(primaryMe)} kJ/100g × 100`
        : `${round1(activeDerKj)} kJ ÷ ${round1(primaryMe)} kJ/100g × 100`,
    result:
      secondaryFoodGrams > 0
        ? `主粮 ${round1(primaryFoodGrams)} g + 辅粮 ${round1(secondaryFoodGrams)} g`
        : `${round1(primaryFoodGrams)} g/天`,
    note:
      treatPct > 0
        ? `已按 ${treatPct}% 预留零食配额（${round1(treatReservedKj)} kJ / ${round1(kjToKcal(treatReservedKj))} kcal）`
        : undefined,
  });

  // 5. 自动喂食器按份出粮计算（针对干粮主粮）
  const mealsPerDay = Math.max(1, plan.mealsPerDay || 3);
  const gramsPerMeal = round1(primaryFoodGrams / mealsPerDay);

  // 减重模式下安全底线克重（不低于 0.8 * RER_ideal）
  const isWeightLoss =
    cat.options.enableBcsManagement &&
    age.exactMonths >= adultAgeMonths &&
    cat.goal === 'lose';
  const minSafeDerKj = isWeightLoss ? 0.8 * rerKj : undefined;
  const minSafePrimaryGrams =
    minSafeDerKj !== undefined
      ? Math.max(0, ((minSafeDerKj - treatReservedKj - secondaryFoodKj) / primaryMe) * 100)
      : undefined;

  let feederPlan: AutoFeederRecommendation | undefined;
  if (plan.enableAutoFeeder) {
    feederPlan = calculateAutoFeederPlan(
      primaryFoodGrams,
      plan.feederPortionGrams || 10,
      mealsPerDay,
      minSafePrimaryGrams
    );

    steps.push({
      label: `5. 自动喂食器排餐（${feederPlan.portionGrams}g/份）`,
      formula: `${round1(primaryFoodGrams)}g ÷ ${feederPlan.portionGrams}g = ${feederPlan.exactPortions} 份`,
      result: `每日 ${feederPlan.recommendedPortions} 份 (${feederPlan.actualGrams}g)，分餐 [${feederPlan.mealDistribution.join(' + ')}]`,
      note: feederPlan.alternateDayPlan
        ? `误差 ${feederPlan.dailyDeltaGrams >= 0 ? '+' : ''}${feederPlan.dailyDeltaGrams}g；亦可单双日 ${feederPlan.alternateDayPlan.dayAPortions}/${feederPlan.alternateDayPlan.dayBPortions} 份交替（均 ${feederPlan.alternateDayPlan.averageGrams}g）`
        : `较理论值偏差 ${feederPlan.dailyDeltaGrams >= 0 ? '+' : ''}${feederPlan.dailyDeltaGrams}g（${feederPlan.dailyDeltaPct >= 0 ? '+' : ''}${feederPlan.dailyDeltaPct}%）`,
    });
  }

  // 6. 推荐参考区间（双体系包络 + ±10% 个体缓冲，换算为纯主粮参考克重）
  const lowDerKj = Math.min(wsavaDerKj, fediafDerKj);
  const highDerKj = Math.max(wsavaDerKj, fediafDerKj);
  const lowRangeG = round1(
    (Math.max(0, lowDerKj * (1 - treatPct / 100) - secondaryFoodKj) / primaryMe) *
      100
  );
  const highRangeG = round1(
    (Math.max(0, highDerKj * (1 - treatPct / 100) - secondaryFoodKj) / primaryMe) *
      100
  );

  // 7. 临床与健康提醒
  if (
    age.exactYears >= 11 &&
    !cat.options.enableSeniorDigestibilityBoost
  ) {
    alerts.push({
      level: 'info',
      code: 'SENIOR_DIGESTIBILITY_TIP',
      title: '高龄猫营养提示（>11 岁）',
      detail:
        '研究显示 11 岁以上猫咪对脂肪和蛋白的消化率会明显下降。若体重有缓慢减轻趋势，建议在档案中勾选“高龄消化率补偿”。',
    });
  }

  if (treatPct > 10) {
    alerts.push({
      level: 'warning',
      code: 'TREAT_OVER_10_PCT',
      title: '零食占比超过 10% 原则',
      detail: `当前设定零食占总热量 ${treatPct}%，建议控制在 10% 以内以免造成营养失衡或挑食。`,
    });
  }

  if (activeDerKj < 0.78 * rerKj) {
    alerts.push({
      level: 'danger',
      code: 'BELOW_SAFE_RER_FLOOR',
      title: '热量低于安全下限（防脂肪肝警告）',
      detail: `当前计算热量（${round1(activeDerKj)} kJ）低于 0.8×RER 安全线（${round1(0.8 * rerKj)} kJ），严禁过度节食，请调高个体系数或咨询兽医。`,
    });
  }

  // 叠加历史体重趋势预警
  alerts.push(...evaluateWeightTrendWarnings(recentRecords));

  return {
    catId: cat.id,
    dateISO,
    age,
    formulaSystem: cat.formulaSystem,
    stageCode: wsavaRes.stageCode,
    stageLabel: wsavaRes.stageLabel,
    currentWeightKg: round2(safeWeight),
    basisWeightKg: round2(basisWeightKg),
    basisWeightReason,
    estimatedIdealWeightKg,
    rerKcal: round1(rerKcal),
    rerKj: round1(rerKj),
    factorK: activeFactorK,
    personalFactorApplied,
    derKcal: round1(activeDerKcal),
    derKj: round1(activeDerKj),
    wsavaDerKj: round1(wsavaDerKj),
    fediafDerKj: round1(fediafDerKj),
    recommendedRangeGrams: [lowRangeG, highRangeG],
    treatReservedKj: round1(treatReservedKj),
    secondaryFoodKj: round1(secondaryFoodKj),
    primaryFoodKj: round1(primaryFoodKj),
    primaryFoodGrams: round1(primaryFoodGrams),
    secondaryFoodGrams: round1(secondaryFoodGrams),
    totalFoodGrams: round1(totalFoodGrams),
    gramsPerMeal,
    feederPlan,
    steps,
    alerts,
  };
}

/**
 * 生成 7 天科学换粮过渡表（旧粮 -> 新粮渐进配比）
 */
export function generateFoodTransitionPlan(
  dailyTargetKj: number,
  oldFoodMeKj: number,
  newFoodMeKj: number
): TransitionDayRow[] {
  const schedule = [
    { day: 1, oldPct: 90, newPct: 10 },
    { day: 2, oldPct: 75, newPct: 25 },
    { day: 3, oldPct: 60, newPct: 40 },
    { day: 4, oldPct: 50, newPct: 50 },
    { day: 5, oldPct: 35, newPct: 65 },
    { day: 6, oldPct: 20, newPct: 80 },
    { day: 7, oldPct: 0, newPct: 100 },
  ];

  return schedule.map(({ day, oldPct, newPct }) => {
    const blendedMe = Math.max(
      1,
      (oldPct / 100) * oldFoodMeKj + (newPct / 100) * newFoodMeKj
    );
    const totalGrams = (dailyTargetKj / blendedMe) * 100;
    const oldGrams = totalGrams * (oldPct / 100);
    const newGrams = totalGrams * (newPct / 100);
    return {
      day,
      oldPct,
      newPct,
      oldGrams: round1(oldGrams),
      newGrams: round1(newGrams),
      totalGrams: round1(totalGrams),
    };
  });
}
