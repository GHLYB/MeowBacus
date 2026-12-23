import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { calculateDailyFeeding } from '../core/nutrition/engine';
import { getTodayISO } from '../core/nutrition/age';
import { indexedDbStorage } from '../storage/db';
import { buildDefaultSeedPayload } from '../storage/seed';
import type {
  AppBackupPayload,
  CatEvent,
  CatProfile,
  FeedingPlan,
  FoodItem,
  WeightRecord,
} from '../types/models';

export interface AppContextValue {
  loading: boolean;
  cats: CatProfile[];
  foods: FoodItem[];
  feedingPlans: FeedingPlan[];
  weightRecords: WeightRecord[];
  catEvents: CatEvent[];
  localDefaultSavedAt: string | null;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  getPlanForCat: (catId: string) => FeedingPlan | undefined;
  getRecordsForCat: (catId: string) => WeightRecord[];
  getLatestWeightForCat: (catId: string) => WeightRecord | undefined;
  getFoodById: (foodId?: string) => FoodItem | undefined;
  saveCat: (cat: CatProfile, initialWeightKg?: number) => Promise<void>;
  deleteCat: (catId: string) => Promise<void>;
  saveFood: (food: FoodItem) => Promise<void>;
  deleteFood: (foodId: string) => Promise<void>;
  saveFeedingPlan: (plan: FeedingPlan) => Promise<void>;
  addOrUpdateWeightRecord: (params: {
    catId: string;
    recordedDate: string;
    weightKg: number;
    bcsScore?: number;
    actualFedGrams?: number;
    notes?: string;
    recordId?: string;
  }) => Promise<void>;
  deleteWeightRecord: (recordId: string) => Promise<void>;
  saveCatEvent: (event: CatEvent) => Promise<void>;
  deleteCatEvent: (eventId: string) => Promise<void>;
  exportBackup: () => Promise<AppBackupPayload>;
  importBackup: (payload: AppBackupPayload) => Promise<void>;
  pinCurrentAsLocalDefault: () => Promise<void>;
  resetToDefaultSeed: () => Promise<void>;
  resetToFactorySeed: () => Promise<void>;
  clearAllToEmpty: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [loading, setLoading] = useState(true);
  const [cats, setCats] = useState<CatProfile[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [feedingPlans, setFeedingPlans] = useState<FeedingPlan[]>([]);
  const [weightRecords, setWeightRecords] = useState<WeightRecord[]>([]);
  const [catEvents, setCatEvents] = useState<CatEvent[]>([]);
  const [localDefaultSavedAt, setLocalDefaultSavedAt] = useState<string | null>(
    null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const reloadFromDb = useCallback(async () => {
    const [data, pinned] = await Promise.all([
      indexedDbStorage.loadAll(),
      indexedDbStorage.getLocalDefaultSnapshot(),
    ]);
    setCats(data.cats);
    setFoods(data.foods);
    setFeedingPlans(data.feedingPlans);
    setWeightRecords(data.weightRecords);
    setCatEvents(data.catEvents);
    setLocalDefaultSavedAt(pinned?.savedAt ?? null);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const initialized = await indexedDbStorage.isInitialized();
        const pinned = await indexedDbStorage.getLocalDefaultSnapshot();

        if (!initialized) {
          // 优先恢复用户固定过的本机默认快照，否则使用出厂默认配置
          const seed = pinned ? pinned.payload : buildDefaultSeedPayload();
          await indexedDbStorage.importBackup(seed);
          if (pinned) {
            await indexedDbStorage.saveLocalDefaultSnapshot(pinned.payload);
          }
        }
        const [data, latestPinned] = await Promise.all([
          indexedDbStorage.loadAll(),
          indexedDbStorage.getLocalDefaultSnapshot(),
        ]);
        if (mounted) {
          setCats(data.cats);
          setFoods(data.foods);
          setFeedingPlans(data.feedingPlans);
          setWeightRecords(data.weightRecords);
          setCatEvents(data.catEvents);
          setLocalDefaultSavedAt(latestPinned?.savedAt ?? null);
        }
      } catch (err) {
        console.error('Failed to load IndexedDB:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const getPlanForCat = useCallback(
    (catId: string) => feedingPlans.find((p) => p.catId === catId),
    [feedingPlans]
  );

  const getRecordsForCat = useCallback(
    (catId: string) =>
      weightRecords
        .filter((r) => r.catId === catId)
        .sort((a, b) => a.recordedDate.localeCompare(b.recordedDate)),
    [weightRecords]
  );

  const getLatestWeightForCat = useCallback(
    (catId: string) => {
      const list = getRecordsForCat(catId);
      return list.length > 0 ? list[list.length - 1] : undefined;
    },
    [getRecordsForCat]
  );

  const getFoodById = useCallback(
    (foodId?: string) => {
      if (!foodId) return foods[0];
      return foods.find((f) => f.id === foodId) ?? foods[0];
    },
    [foods]
  );

  const saveCat = useCallback(
    async (cat: CatProfile, initialWeightKg?: number) => {
      const nowIso = new Date().toISOString();
      const updatedCat: CatProfile = {
        ...cat,
        updatedAt: nowIso,
        createdAt: cat.createdAt || nowIso,
      };
      await indexedDbStorage.saveCat(updatedCat);

      const existingPlan = feedingPlans.find((p) => p.catId === updatedCat.id);
      let activePlan = existingPlan;
      const defaultFood = foods.find((f) => f.isActive) ?? foods[0];

      if (!activePlan && defaultFood) {
        activePlan = {
          id: createId('plan'),
          catId: updatedCat.id,
          mode: 'pure_dry',
          primaryFoodId: defaultFood.id,
          secondaryFixedGrams: 0,
          dualFoodSecondaryRatioPct: 0,
          enableTreatDeduction: false,
          treatCaloriePct: 0,
          enableAutoFeeder: true,
          feederPortionGrams: 10,
          mealsPerDay: 3,
          updatedAt: nowIso,
        };
        await indexedDbStorage.saveFeedingPlan(activePlan);
      }

      if (
        initialWeightKg &&
        initialWeightKg > 0 &&
        defaultFood &&
        activePlan &&
        !weightRecords.some((r) => r.catId === updatedCat.id)
      ) {
        const today = getTodayISO();
        const calc = calculateDailyFeeding({
          cat: updatedCat,
          currentWeightKg: initialWeightKg,
          primaryFood: defaultFood,
          plan: activePlan,
          dateISO: today,
        });
        await indexedDbStorage.saveWeightRecord({
          id: createId('rec'),
          catId: updatedCat.id,
          recordedDate: today,
          weightKg: initialWeightKg,
          bcsScore: updatedCat.bcsScore,
          ageDaysSnapshot: calc.age.totalDays,
          formulaSystemSnapshot: calc.formulaSystem,
          stageLabelSnapshot: calc.stageLabel,
          factorKSnapshot: calc.factorK,
          rerKjSnapshot: calc.rerKj,
          derKjSnapshot: calc.derKj,
          primaryFoodNameSnapshot: defaultFood.name,
          primaryFoodMeKjSnapshot: defaultFood.meKjPer100g,
          recommendedPrimaryGrams: calc.primaryFoodGrams,
          recommendedSecondaryGrams: calc.secondaryFoodGrams,
          recommendedTotalGrams: calc.totalFoodGrams,
          recommendedFeederPortions: calc.feederPlan?.recommendedPortions,
          notes: '建档初始体重',
          createdAt: nowIso,
        });
      }

      await reloadFromDb();
      showToast(`已保存猫咪档案：${updatedCat.name}`);
    },
    [feedingPlans, foods, weightRecords, reloadFromDb, showToast]
  );

  const deleteCat = useCallback(
    async (catId: string) => {
      await indexedDbStorage.deleteCat(catId);
      await reloadFromDb();
      showToast('已删除猫咪档案及相关记录');
    },
    [reloadFromDb, showToast]
  );

  const saveFood = useCallback(
    async (food: FoodItem) => {
      const nowIso = new Date().toISOString();
      const updated: FoodItem = {
        ...food,
        updatedAt: nowIso,
        createdAt: food.createdAt || nowIso,
      };
      await indexedDbStorage.saveFood(updated);
      await reloadFromDb();
      showToast(`已保存猫粮：${updated.name}`);
    },
    [reloadFromDb, showToast]
  );

  const deleteFood = useCallback(
    async (foodId: string) => {
      await indexedDbStorage.deleteFood(foodId);
      await reloadFromDb();
      showToast('已移除该款食物');
    },
    [reloadFromDb, showToast]
  );

  const saveFeedingPlan = useCallback(
    async (plan: FeedingPlan) => {
      await indexedDbStorage.saveFeedingPlan({
        ...plan,
        updatedAt: new Date().toISOString(),
      });
      await reloadFromDb();
      showToast('已更新喂养与喂食器方案');
    },
    [reloadFromDb, showToast]
  );

  const addOrUpdateWeightRecord = useCallback(
    async (params: {
      catId: string;
      recordedDate: string;
      weightKg: number;
      bcsScore?: number;
      actualFedGrams?: number;
      notes?: string;
      recordId?: string;
    }) => {
      const cat = cats.find((c) => c.id === params.catId);
      if (!cat) return;

      const plan =
        feedingPlans.find((p) => p.catId === cat.id) ??
        ({
          id: createId('plan'),
          catId: cat.id,
          mode: 'pure_dry',
          primaryFoodId: foods[0]?.id ?? '',
          secondaryFixedGrams: 0,
          dualFoodSecondaryRatioPct: 0,
          enableTreatDeduction: false,
          treatCaloriePct: 0,
          enableAutoFeeder: true,
          feederPortionGrams: 10,
          mealsPerDay: 3,
          updatedAt: new Date().toISOString(),
        } as FeedingPlan);

      const primaryFood =
        foods.find((f) => f.id === plan.primaryFoodId) ?? foods[0];
      const secondaryFood = plan.secondaryFoodId
        ? foods.find((f) => f.id === plan.secondaryFoodId)
        : undefined;

      if (!primaryFood) {
        showToast('请先在猫粮库中添加至少一款主粮');
        return;
      }

      const bcs = params.bcsScore ?? cat.bcsScore;
      const calc = calculateDailyFeeding({
        cat,
        currentWeightKg: params.weightKg,
        primaryFood,
        secondaryFood,
        plan,
        dateISO: params.recordedDate,
        bcsOverride: bcs,
      });

      const sameDayExisting = !params.recordId
        ? weightRecords.find(
            (r) =>
              r.catId === params.catId &&
              r.recordedDate === params.recordedDate
          )
        : undefined;

      const record: WeightRecord = {
        id: params.recordId ?? sameDayExisting?.id ?? createId('rec'),
        catId: params.catId,
        recordedDate: params.recordedDate,
        weightKg: params.weightKg,
        bcsScore: bcs,
        ageDaysSnapshot: calc.age.totalDays,
        formulaSystemSnapshot: calc.formulaSystem,
        stageLabelSnapshot: calc.stageLabel,
        factorKSnapshot: calc.factorK,
        rerKjSnapshot: calc.rerKj,
        derKjSnapshot: calc.derKj,
        primaryFoodNameSnapshot: primaryFood.name,
        primaryFoodMeKjSnapshot: primaryFood.meKjPer100g,
        recommendedPrimaryGrams: calc.primaryFoodGrams,
        recommendedSecondaryGrams: calc.secondaryFoodGrams,
        recommendedTotalGrams: calc.totalFoodGrams,
        recommendedFeederPortions: calc.feederPlan?.recommendedPortions,
        actualFedGrams: params.actualFedGrams,
        notes: params.notes ?? '',
        createdAt: sameDayExisting?.createdAt ?? new Date().toISOString(),
      };

      await indexedDbStorage.saveWeightRecord(record);

      if (params.bcsScore !== undefined && params.bcsScore !== cat.bcsScore) {
        await indexedDbStorage.saveCat({
          ...cat,
          bcsScore: params.bcsScore,
          updatedAt: new Date().toISOString(),
        });
      }

      await reloadFromDb();
    },
    [cats, feedingPlans, foods, weightRecords, reloadFromDb, showToast]
  );

  const deleteWeightRecord = useCallback(
    async (recordId: string) => {
      await indexedDbStorage.deleteWeightRecord(recordId);
      await reloadFromDb();
      showToast('已删除该条称重记录');
    },
    [reloadFromDb, showToast]
  );

  const saveCatEvent = useCallback(
    async (event: CatEvent) => {
      await indexedDbStorage.saveCatEvent(event);
      await reloadFromDb();
      showToast(`已记录成长事件：${event.title}`);
    },
    [reloadFromDb, showToast]
  );

  const deleteCatEvent = useCallback(
    async (eventId: string) => {
      await indexedDbStorage.deleteCatEvent(eventId);
      await reloadFromDb();
      showToast('已删除事件标记');
    },
    [reloadFromDb, showToast]
  );

  const exportBackup = useCallback(async () => {
    return indexedDbStorage.exportBackup();
  }, []);

  const importBackup = useCallback(
    async (payload: AppBackupPayload) => {
      await indexedDbStorage.importBackup(payload);
      await reloadFromDb();
      showToast('备份数据已成功导入并持久保存到本地！');
    },
    [reloadFromDb, showToast]
  );

  const pinCurrentAsLocalDefault = useCallback(async () => {
    const snapshot = await indexedDbStorage.exportBackup();
    await indexedDbStorage.saveLocalDefaultSnapshot(snapshot);
    await reloadFromDb();
    showToast('已将当前全部猫咪、猫粮与方案固定为本机默认配置！');
  }, [reloadFromDb, showToast]);

  const resetToDefaultSeed = useCallback(async () => {
    const pinned = await indexedDbStorage.getLocalDefaultSnapshot();
    if (pinned) {
      await indexedDbStorage.importBackup(pinned.payload);
      await reloadFromDb();
      showToast('已恢复为你固定的本机默认配置');
      return;
    }
    const seed = buildDefaultSeedPayload();
    await indexedDbStorage.importBackup(seed);
    await reloadFromDb();
    showToast('已恢复为默认演示数据');
  }, [reloadFromDb, showToast]);

  const resetToFactorySeed = useCallback(async () => {
    await indexedDbStorage.clearLocalDefaultSnapshot();
    const seed = buildDefaultSeedPayload();
    await indexedDbStorage.importBackup(seed);
    await reloadFromDb();
    showToast('已清除自定义默认并恢复为初始出厂配置');
  }, [reloadFromDb, showToast]);

  const clearAllToEmpty = useCallback(async () => {
    await indexedDbStorage.clearAllData();
    await reloadFromDb();
    showToast('已清空数据，可作为全新空白账本使用');
  }, [reloadFromDb, showToast]);

  const value = useMemo<AppContextValue>(
    () => ({
      loading,
      cats,
      foods,
      feedingPlans,
      weightRecords,
      catEvents,
      localDefaultSavedAt,
      toastMessage,
      showToast,
      getPlanForCat,
      getRecordsForCat,
      getLatestWeightForCat,
      getFoodById,
      saveCat,
      deleteCat,
      saveFood,
      deleteFood,
      saveFeedingPlan,
      addOrUpdateWeightRecord,
      deleteWeightRecord,
      saveCatEvent,
      deleteCatEvent,
      exportBackup,
      importBackup,
      pinCurrentAsLocalDefault,
      resetToDefaultSeed,
      resetToFactorySeed,
      clearAllToEmpty,
    }),
    [
      loading,
      cats,
      foods,
      feedingPlans,
      weightRecords,
      catEvents,
      localDefaultSavedAt,
      toastMessage,
      showToast,
      getPlanForCat,
      getRecordsForCat,
      getLatestWeightForCat,
      getFoodById,
      saveCat,
      deleteCat,
      saveFood,
      deleteFood,
      saveFeedingPlan,
      addOrUpdateWeightRecord,
      deleteWeightRecord,
      saveCatEvent,
      deleteCatEvent,
      exportBackup,
      importBackup,
      pinCurrentAsLocalDefault,
      resetToDefaultSeed,
      resetToFactorySeed,
      clearAllToEmpty,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
