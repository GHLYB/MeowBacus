import { calculateDailyFeeding } from '../core/nutrition/engine';
import { formatDateISO, getTodayISO } from '../core/nutrition/age';
import type {
  AppBackupPayload,
  CatEvent,
  CatProfile,
  FeedingPlan,
  FoodItem,
  WeightRecord,
} from '../types/models';

export const CAT_AVATAR_COLORS = [
  '#D97736', // 暖橘琥珀
  '#334155', // 墨青岩灰
  '#9A6B26', // 古铜金
  '#2E7D5B', // 鼠尾草绿
  '#7C5CBF', // 丁香紫
  '#C2516B', // 玫瑰豆沙
  '#2563EB', // 晴空蓝
  '#0F766E', // 青松绿
];

function daysAgoISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return formatDateISO(d);
}

/**
 * 开源版通用演示配置（完全脱敏，不含任何个人隐私数据）：
 * - 示例主粮：示例全价成幼猫干粮（1650 kJ/100g）+ 示例主食罐头（420 kJ/100g）
 * - 示例猫咪：年糕（约 2 岁成年已绝育）与 布丁（约 5 月龄幼猫未绝育）
 * - 附带数条演示称重记录，方便首次打开即体验双轴成长图与多猫对比图
 * 用户可随时编辑/删除，或在「数据与标准」页一键清空为纯空白账本。
 */
export function buildDefaultSeedPayload(): AppBackupPayload {
  const nowIso = new Date().toISOString();
  const todayISO = getTodayISO();

  const demoDryFood: FoodItem = {
    id: 'food-demo-dry',
    brand: '示例品牌',
    name: '全价高蛋白干粮（示例）',
    category: 'dry',
    meKjPer100g: 1650,
    isMeEstimated: false,
    packageWeightG: 5000,
    packagePrice: 320,
    isActive: true,
    notes: '开源演示主粮：代谢能 1650 kJ/100g（约 3944 kcal/kg），可自由替换为自用猫粮',
    createdAt: '2026-01-01T00:00:01Z',
    updatedAt: nowIso,
  };

  const demoWetFood: FoodItem = {
    id: 'food-demo-wet',
    brand: '示例品牌',
    name: '鸡肉慕斯主食罐（示例）',
    category: 'wet',
    meKjPer100g: 420,
    isMeEstimated: false,
    packageWeightG: 85,
    packagePrice: 12,
    isActive: true,
    notes: '开源演示湿粮：代谢能 420 kJ/100g（约 100 kcal/100g），可用于体验干湿混喂',
    createdAt: '2026-01-01T00:00:02Z',
    updatedAt: nowIso,
  };

  const defaultOptions = {
    largeLateMaturingBreed: false,
    enableBcsManagement: false,
    enableSeniorDigestibilityBoost: false,
    enableReproductiveMode: false,
    enablePersonalFactor: false,
    useSmoothKittenCurve: true,
  };

  const cats: CatProfile[] = [
    {
      id: 'cat-demo-mochi',
      name: '年糕（示例）',
      breed: '橘白田园猫',
      avatarColor: '#D97736',
      gender: 'male',
      birthday: daysAgoISO(730), // 约 2 岁
      isNeutered: true,
      neuteredDate: daysAgoISO(480),
      activityLevel: 'normal',
      goal: 'maintain',
      bcsScore: 5,
      idealWeightKg: 4.2,
      personalFactor: 1.0,
      formulaSystem: 'wsava',
      options: { ...defaultOptions },
      notes: '示例成年已绝育猫档案，可自由修改或清空重建。',
      createdAt: '2026-01-01T00:00:01Z',
      updatedAt: nowIso,
    },
    {
      id: 'cat-demo-pudding',
      name: '布丁（示例）',
      breed: '短毛家猫',
      avatarColor: '#2E7D5B',
      gender: 'female',
      birthday: daysAgoISO(155), // 约 5 个月
      isNeutered: false,
      activityLevel: 'normal',
      goal: 'auto',
      bcsScore: 5,
      idealWeightKg: 4.0,
      personalFactor: 1.0,
      formulaSystem: 'wsava',
      options: { ...defaultOptions },
      notes: '示例生长期幼猫档案，展示幼猫月龄平滑插值计算效果。',
      createdAt: '2026-01-01T00:00:02Z',
      updatedAt: nowIso,
    },
  ];

  const feedingPlans: FeedingPlan[] = [
    {
      id: 'plan-demo-mochi',
      catId: 'cat-demo-mochi',
      mode: 'pure_dry',
      primaryFoodId: demoDryFood.id,
      secondaryFixedGrams: 0,
      dualFoodSecondaryRatioPct: 0,
      enableTreatDeduction: false,
      treatCaloriePct: 0,
      enableAutoFeeder: true,
      feederPortionGrams: 10,
      mealsPerDay: 3,
      updatedAt: nowIso,
    },
    {
      id: 'plan-demo-pudding',
      catId: 'cat-demo-pudding',
      mode: 'pure_dry',
      primaryFoodId: demoDryFood.id,
      secondaryFixedGrams: 0,
      dualFoodSecondaryRatioPct: 0,
      enableTreatDeduction: false,
      treatCaloriePct: 0,
      enableAutoFeeder: true,
      feederPortionGrams: 10,
      mealsPerDay: 4,
      updatedAt: nowIso,
    },
  ];

  const sampleHistories: Array<{
    cat: CatProfile;
    plan: FeedingPlan;
    points: Array<{ daysAgo: number; weightKg: number; notes: string }>;
  }> = [
    {
      cat: cats[0],
      plan: feedingPlans[0],
      points: [
        { daysAgo: 60, weightKg: 4.1, notes: '示例历史称重' },
        { daysAgo: 30, weightKg: 4.18, notes: '示例历史称重' },
        { daysAgo: 0, weightKg: 4.2, notes: '示例当前体重' },
      ],
    },
    {
      cat: cats[1],
      plan: feedingPlans[1],
      points: [
        { daysAgo: 60, weightKg: 1.35, notes: '3 月龄示例称重' },
        { daysAgo: 30, weightKg: 1.82, notes: '4 月龄示例称重' },
        { daysAgo: 0, weightKg: 2.25, notes: '5 月龄示例称重' },
      ],
    },
  ];

  const weightRecords: WeightRecord[] = [];
  for (const group of sampleHistories) {
    group.points.forEach((pt, idx) => {
      const dateStr = pt.daysAgo === 0 ? todayISO : daysAgoISO(pt.daysAgo);
      const calc = calculateDailyFeeding({
        cat: group.cat,
        currentWeightKg: pt.weightKg,
        primaryFood: demoDryFood,
        plan: group.plan,
        dateISO: dateStr,
      });
      weightRecords.push({
        id: `rec-demo-${group.cat.id}-${idx}`,
        catId: group.cat.id,
        recordedDate: dateStr,
        weightKg: pt.weightKg,
        bcsScore: group.cat.bcsScore,
        ageDaysSnapshot: calc.age.totalDays,
        formulaSystemSnapshot: calc.formulaSystem,
        stageLabelSnapshot: calc.stageLabel,
        factorKSnapshot: calc.factorK,
        rerKjSnapshot: calc.rerKj,
        derKjSnapshot: calc.derKj,
        primaryFoodNameSnapshot: demoDryFood.name,
        primaryFoodMeKjSnapshot: demoDryFood.meKjPer100g,
        recommendedPrimaryGrams: calc.primaryFoodGrams,
        recommendedSecondaryGrams: calc.secondaryFoodGrams,
        recommendedTotalGrams: calc.totalFoodGrams,
        recommendedFeederPortions: calc.feederPlan?.recommendedPortions,
        notes: pt.notes,
        createdAt: nowIso,
      });
    });
  }

  const catEvents: CatEvent[] = [
    {
      id: 'evt-demo-food',
      catId: 'cat-demo-mochi',
      eventDate: daysAgoISO(30),
      eventType: 'food_change',
      title: '切换高蛋白干粮（示例）',
      notes: '里程碑事件示例，可在猫咪档案中增删',
    },
  ];

  return {
    schemaVersion: 2,
    exportedAt: nowIso,
    appName: 'MeowBacus · 喵算盘',
    preferences: { theme: 'dark' },
    cats,
    foods: [demoDryFood, demoWetFood],
    feedingPlans,
    weightRecords,
    catEvents,
  };
}

/**
 * 导出 CSV 报表（含 UTF-8 BOM 方便 Excel 直接打开不乱码，带去宠物医院可直接展示）
 */
export function buildCsvReport(
  cats: CatProfile[],
  records: WeightRecord[]
): string {
  const catMap = new Map(cats.map((c) => [c.id, c]));
  const headers = [
    '称重日期',
    '猫咪姓名',
    '品种',
    '当时年龄(天)',
    '体况BCS',
    '实测体重(kg)',
    '计算体系',
    '生命阶段',
    '系数K',
    'RER(kJ)',
    'DER(kJ)',
    '主粮名称',
    '主粮ME(kJ/100g)',
    '推荐主粮(g)',
    '推荐辅粮(g)',
    '推荐喂食器份数',
    '备注',
  ];

  const escapeCsv = (val: string | number | undefined) => {
    const str = val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = [...records]
    .sort((a, b) => b.recordedDate.localeCompare(a.recordedDate))
    .map((r) => {
      const cat = catMap.get(r.catId);
      return [
        r.recordedDate,
        cat?.name ?? '未知',
        cat?.breed ?? '',
        r.ageDaysSnapshot,
        r.bcsScore,
        r.weightKg,
        r.formulaSystemSnapshot.toUpperCase(),
        r.stageLabelSnapshot,
        r.factorKSnapshot,
        r.rerKjSnapshot,
        r.derKjSnapshot,
        r.primaryFoodNameSnapshot,
        r.primaryFoodMeKjSnapshot,
        r.recommendedPrimaryGrams,
        r.recommendedSecondaryGrams,
        r.recommendedFeederPortions ?? '',
        r.notes,
      ]
        .map(escapeCsv)
        .join(',');
    });

  return '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
}
