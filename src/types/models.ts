export type FormulaSystem = 'wsava' | 'fediaf';

export type Gender = 'male' | 'female' | 'unknown';

export type ActivityLevel = 'low' | 'normal' | 'high';

export type FeedingGoal =
  | 'auto'
  | 'maintain'
  | 'lose'
  | 'gain'
  | 'gestation'
  | 'lactation';

export type FoodCategory =
  | 'dry'
  | 'wet'
  | 'freeze_dried'
  | 'raw_cooked'
  | 'treat';

export type FeedingMode =
  | 'pure_dry'
  | 'mixed_wet'
  | 'dual_food'
  | 'single_other';

export interface CatSpecialOptions {
  /** 大型晚熟品种（如缅因/布偶/挪威森林），幼猫生长期延至 18 月龄 */
  largeLateMaturingBreed: boolean;
  /** 体况管理模式（开启 BCS 9 分制校准、超重按理想体重计算、防脂肪肝预警） */
  enableBcsManagement: boolean;
  /** 高龄消化率补偿（>11 岁按 AAHA 共识适度上浮能量系数，防止肌少症） */
  enableSeniorDigestibilityBoost: boolean;
  /** 孕产期营养模式（未绝育母猫适用） */
  enableReproductiveMode: boolean;
  /** 个体代谢微调开关 */
  enablePersonalFactor: boolean;
  /** 幼猫月龄平滑插值曲线（默认开启，消除 4/8/12 月龄阶梯跳变） */
  useSmoothKittenCurve: boolean;
}

export interface CatProfile {
  id: string;
  name: string;
  breed: string;
  avatarColor: string;
  gender: Gender;
  /** YYYY-MM-DD */
  birthday: string;
  isNeutered: boolean;
  /** YYYY-MM-DD */
  neuteredDate?: string;
  activityLevel: ActivityLevel;
  goal: FeedingGoal;
  /** 1-9 scale, 5 = ideal */
  bcsScore: number;
  /** 目标理想体重（减重/增重用）或预期成年体重（幼猫 NRC/FEDIAF 模型用） */
  idealWeightKg?: number;
  /** 个体代谢微调系数，默认 1.0 */
  personalFactor: number;
  formulaSystem: FormulaSystem;
  lactationKittenCount?: number;
  lactationWeek?: number;
  options: CatSpecialOptions;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface FoodItem {
  id: string;
  brand: string;
  name: string;
  category: FoodCategory;
  /** 主存储单位：代谢能 kJ/100g */
  meKjPer100g: number;
  /** 是否通过营养保证值估算 */
  isMeEstimated: boolean;
  proteinPct?: number;
  fatPct?: number;
  fiberPct?: number;
  moisturePct?: number;
  ashPct?: number;
  /** 单袋/单罐净重（g） */
  packageWeightG?: number;
  /** 单袋/单罐参考价（元） */
  packagePrice?: number;
  isActive: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeedingPlan {
  id: string;
  catId: string;
  mode: FeedingMode;
  primaryFoodId: string;
  secondaryFoodId?: string;
  /** 干湿混喂时每日固定湿粮/辅粮克重（g） */
  secondaryFixedGrams: number;
  /** 双粮混喂时辅粮（新粮）占比 % (0-100) */
  dualFoodSecondaryRatioPct: number;
  /** 是否开启零食热量扣减 */
  enableTreatDeduction: boolean;
  /** 零食预留热量占比 % (推荐 <= 10) */
  treatCaloriePct: number;
  /** 是否开启自动喂食器按份出粮 */
  enableAutoFeeder: boolean;
  /** 自动喂食器每份出粮克重（g），默认 10 */
  feederPortionGrams: number;
  /** 每日分餐数 */
  mealsPerDay: number;
  updatedAt: string;
}

export interface WeightRecord {
  id: string;
  catId: string;
  /** YYYY-MM-DD */
  recordedDate: string;
  weightKg: number;
  bcsScore: number;
  ageDaysSnapshot: number;
  formulaSystemSnapshot: FormulaSystem;
  stageLabelSnapshot: string;
  factorKSnapshot: number;
  rerKjSnapshot: number;
  derKjSnapshot: number;
  primaryFoodNameSnapshot: string;
  primaryFoodMeKjSnapshot: number;
  recommendedPrimaryGrams: number;
  recommendedSecondaryGrams: number;
  recommendedTotalGrams: number;
  recommendedFeederPortions?: number;
  actualFedGrams?: number;
  notes: string;
  createdAt: string;
}

export type CatEventType =
  | 'neuter'
  | 'food_change'
  | 'vaccine'
  | 'deworm'
  | 'vet'
  | 'other';

export interface CatEvent {
  id: string;
  catId: string;
  /** YYYY-MM-DD */
  eventDate: string;
  eventType: CatEventType;
  title: string;
  notes: string;
}

export type ThemePreference = 'dark' | 'light';

export interface AppPreferences {
  theme: ThemePreference;
}

export type StorageMode = 'sqlite_server' | 'indexeddb_local';

export interface ServerHealthInfo {
  ok: boolean;
  mode: 'sqlite';
  version: string;
  dbFile: string;
  lanUrls: string[];
  serverTime: string;
}

export interface AppBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  appName: string;
  preferences?: AppPreferences;
  cats: CatProfile[];
  foods: FoodItem[];
  feedingPlans: FeedingPlan[];
  weightRecords: WeightRecord[];
  catEvents: CatEvent[];
}
