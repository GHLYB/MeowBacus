import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { calculateDailyFeeding } from '../core/nutrition/engine';
import { getTodayISO } from '../core/nutrition/age';
import {
  dismissStarNudge as persistDismissStarNudge,
  getUsageActions,
  incrementUsageActions,
  isStarNudgeDismissed,
} from '../config/project';
import { indexedDbStorage } from '../storage/db';
import { detectAndSelectStorage, getActiveStorage } from '../storage/runtime';
import { buildDefaultSeedPayload } from '../storage/seed';
import { useTheme } from './ThemeContext';
import type {
  AppBackupPayload,
  CatEvent,
  CatProfile,
  FeedingPlan,
  FoodItem,
  ServerHealthInfo,
  StorageMode,
  WeightRecord,
} from '../types/models';

export interface AppContextValue {
  loading: boolean;
  syncing: boolean;
  storageMode: StorageMode;
  serverHealth: ServerHealthInfo | null;
  browserLegacyCatCount: number;
  cats: CatProfile[];
  foods: FoodItem[];
  feedingPlans: FeedingPlan[];
  weightRecords: WeightRecord[];
  catEvents: CatEvent[];
  localDefaultSavedAt: string | null;
  showStarNudge: boolean;
  dismissStarNudge: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  refreshFromStorage: (silent?: boolean) => Promise<void>;
  migrateBrowserDataToServer: () => Promise<void>;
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
  const { syncThemeFromExternal } = useTheme();

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [storageMode, setStorageMode] =
    useState<StorageMode>('indexeddb_local');
  const [serverHealth, setServerHealth] = useState<ServerHealthInfo | null>(
    null
  );
  const [browserLegacyCatCount, setBrowserLegacyCatCount] = useState(0);

  const [cats, setCats] = useState<CatProfile[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [feedingPlans, setFeedingPlans] = useState<FeedingPlan[]>([]);
  const [weightRecords, setWeightRecords] = useState<WeightRecord[]>([]);
  const [catEvents, setCatEvents] = useState<CatEvent[]>([]);
  const [localDefaultSavedAt, setLocalDefaultSavedAt] = useState<string | null>(
    null
  );
  const [usageActions, setUsageActions] = useState<number>(() =>
    getUsageActions()
  );
  const [starNudgeDismissed, setStarNudgeDismissed] = useState<boolean>(() =>
    isStarNudgeDismissed()
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const lastSyncRef = useRef<number>(0);

  const trackUserAction = useCallback(() => {
    setUsageActions(incrementUsageActions());
  }, []);

  const dismissStarNudge = useCallback(() => {
    persistDismissStarNudge();
    setStarNudgeDismissed(true);
  }, []);

  const showStarNudge = !starNudgeDismissed && usageActions >= 2;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const reloadFromActiveStorage = useCallback(async () => {
    const storage = getActiveStorage();
    const [data, pinned] = await Promise.all([
      storage.loadAll(),
      storage.getLocalDefaultSnapshot(),
    ]);
    setCats(data.cats);
    setFoods(data.foods);
    setFeedingPlans(data.feedingPlans);
    setWeightRecords(data.weightRecords);
    setCatEvents(data.catEvents);
    setLocalDefaultSavedAt(pinned?.savedAt ?? null);
    lastSyncRef.current = Date.now();
    return data;
  }, []);

  const refreshFromStorage = useCallback(
    async (silent = false) => {
      setSyncing(true);
      try {
        const data = await reloadFromActiveStorage();
        if (data.preferences?.theme) {
          syncThemeFromExternal(data.preferences.theme);
        }
        if (!silent) {
          showToast('已从 SQLite 主机同步最新数据');
        }
      } catch (err) {
        if (!silent) {
          showToast(
            `同步失败：${err instanceof Error ? err.message : '网络异常'}`
          );
        }
      } finally {
        setSyncing(false);
      }
    },
    [reloadFromActiveStorage, syncThemeFromExternal, showToast]
  );

  // 初始化探测运行模式并加载数据
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { storage, mode, health } = await detectAndSelectStorage();
        if (!mounted) return;
        setStorageMode(mode);
        setServerHealth(health);

        const initialized = await storage.isInitialized();
        const pinned = await storage.getLocalDefaultSnapshot();

        if (!initialized) {
          const seed = pinned ? pinned.payload : buildDefaultSeedPayload();
          await storage.importBackup(seed);
          if (pinned) {
            await storage.saveLocalDefaultSnapshot(pinned.payload);
          }
        }

        const [data, latestPinned] = await Promise.all([
          storage.loadAll(),
          storage.getLocalDefaultSnapshot(),
        ]);

        // 在 SQLite 家庭主机模式下，顺便检查本机浏览器 IndexedDB 是否存在旧数据以便一键迁移
        let legacyCount = 0;
        if (mode === 'sqlite_server') {
          try {
            const localState = await indexedDbStorage.loadAll();
            legacyCount = localState.cats.length;
          } catch {
            legacyCount = 0;
          }
        }

        if (mounted) {
          setCats(data.cats);
          setFoods(data.foods);
          setFeedingPlans(data.feedingPlans);
          setWeightRecords(data.weightRecords);
          setCatEvents(data.catEvents);
          setLocalDefaultSavedAt(latestPinned?.savedAt ?? null);
          setBrowserLegacyCatCount(legacyCount);
          lastSyncRef.current = Date.now();
        }
      } catch (err) {
        console.error('Failed to initialize storage:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // 家庭主机模式下：切回标签页自动静默拉取最新 SQLite 状态（实现手机录入→电脑即刻同步）
  useEffect(() => {
    if (storageMode !== 'sqlite_server') return;

    const triggerSync = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastSyncRef.current < 2000) return;
      refreshFromStorage(true).catch(() => {});
    };

    window.addEventListener('focus', triggerSync);
    document.addEventListener('visibilitychange', triggerSync);
    return () => {
      window.removeEventListener('focus', triggerSync);
      document.removeEventListener('visibilitychange', triggerSync);
    };
  }, [storageMode, refreshFromStorage]);

  const migrateBrowserDataToServer = useCallback(async () => {
    if (storageMode !== 'sqlite_server') return;
    const localBackup = await indexedDbStorage.exportBackup();
    if (!localBackup.cats.length && !localBackup.foods.length) {
      showToast('当前浏览器中没有可迁移的数据');
      return;
    }
    const storage = getActiveStorage();
    await storage.importBackup(localBackup);
    await reloadFromActiveStorage();
    if (localBackup.preferences?.theme) {
      syncThemeFromExternal(localBackup.preferences.theme);
    }
    showToast(
      `已将本机浏览器中的 ${localBackup.cats.length} 只猫及全部记录写入 SQLite 硬盘！`
    );
  }, [storageMode, reloadFromActiveStorage, syncThemeFromExternal, showToast]);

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
      const storage = getActiveStorage();
      const nowIso = new Date().toISOString();
      const updatedCat: CatProfile = {
        ...cat,
        updatedAt: nowIso,
        createdAt: cat.createdAt || nowIso,
      };
      await storage.saveCat(updatedCat);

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
        await storage.saveFeedingPlan(activePlan);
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
        await storage.saveWeightRecord({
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

      await reloadFromActiveStorage();
      trackUserAction();
      showToast(`已保存猫咪档案：${updatedCat.name}`);
    },
    [feedingPlans, foods, weightRecords, reloadFromActiveStorage, trackUserAction, showToast]
  );

  const deleteCat = useCallback(
    async (catId: string) => {
      await getActiveStorage().deleteCat(catId);
      await reloadFromActiveStorage();
      showToast('已删除猫咪档案及相关记录');
    },
    [reloadFromActiveStorage, showToast]
  );

  const saveFood = useCallback(
    async (food: FoodItem) => {
      const nowIso = new Date().toISOString();
      const updated: FoodItem = {
        ...food,
        updatedAt: nowIso,
        createdAt: food.createdAt || nowIso,
      };
      await getActiveStorage().saveFood(updated);
      await reloadFromActiveStorage();
      trackUserAction();
      showToast(`已保存猫粮：${updated.name}`);
    },
    [reloadFromActiveStorage, trackUserAction, showToast]
  );

  const deleteFood = useCallback(
    async (foodId: string) => {
      await getActiveStorage().deleteFood(foodId);
      await reloadFromActiveStorage();
      showToast('已移除该款食物');
    },
    [reloadFromActiveStorage, showToast]
  );

  const saveFeedingPlan = useCallback(
    async (plan: FeedingPlan) => {
      await getActiveStorage().saveFeedingPlan({
        ...plan,
        updatedAt: new Date().toISOString(),
      });
      await reloadFromActiveStorage();
      trackUserAction();
      showToast('已更新喂养与喂食器方案');
    },
    [reloadFromActiveStorage, trackUserAction, showToast]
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

      const storage = getActiveStorage();
      await storage.saveWeightRecord(record);

      if (params.bcsScore !== undefined && params.bcsScore !== cat.bcsScore) {
        await storage.saveCat({
          ...cat,
          bcsScore: params.bcsScore,
          updatedAt: new Date().toISOString(),
        });
      }

      await reloadFromActiveStorage();
      trackUserAction();
    },
    [cats, feedingPlans, foods, weightRecords, reloadFromActiveStorage, trackUserAction, showToast]
  );

  const deleteWeightRecord = useCallback(
    async (recordId: string) => {
      await getActiveStorage().deleteWeightRecord(recordId);
      await reloadFromActiveStorage();
      showToast('已删除该条称重记录');
    },
    [reloadFromActiveStorage, showToast]
  );

  const saveCatEvent = useCallback(
    async (event: CatEvent) => {
      await getActiveStorage().saveCatEvent(event);
      await reloadFromActiveStorage();
      showToast(`已记录成长事件：${event.title}`);
    },
    [reloadFromActiveStorage, showToast]
  );

  const deleteCatEvent = useCallback(
    async (eventId: string) => {
      await getActiveStorage().deleteCatEvent(eventId);
      await reloadFromActiveStorage();
      showToast('已删除事件标记');
    },
    [reloadFromActiveStorage, showToast]
  );

  const exportBackup = useCallback(async () => {
    return getActiveStorage().exportBackup();
  }, []);

  const importBackup = useCallback(
    async (payload: AppBackupPayload) => {
      await getActiveStorage().importBackup(payload);
      await reloadFromActiveStorage();
      if (
        payload.preferences?.theme === 'dark' ||
        payload.preferences?.theme === 'light'
      ) {
        syncThemeFromExternal(payload.preferences.theme);
      }
      showToast(
        storageMode === 'sqlite_server'
          ? '全量备份已导入并写入 SQLite 硬盘数据库！'
          : '全量备份已导入并持久保存到本地！'
      );
    },
    [reloadFromActiveStorage, syncThemeFromExternal, storageMode, showToast]
  );

  const pinCurrentAsLocalDefault = useCallback(async () => {
    const storage = getActiveStorage();
    const snapshot = await storage.exportBackup();
    await storage.saveLocalDefaultSnapshot(snapshot);
    await reloadFromActiveStorage();
    showToast('已将当前全部档案、猫粮、方案与主题固定为默认快照！');
  }, [reloadFromActiveStorage, showToast]);

  const resetToDefaultSeed = useCallback(async () => {
    const storage = getActiveStorage();
    const pinned = await storage.getLocalDefaultSnapshot();
    if (pinned) {
      await storage.importBackup(pinned.payload);
      await reloadFromActiveStorage();
      if (pinned.payload.preferences?.theme) {
        syncThemeFromExternal(pinned.payload.preferences.theme);
      }
      showToast('已恢复为你固定的默认快照配置');
      return;
    }
    const seed = buildDefaultSeedPayload();
    await storage.importBackup(seed);
    await reloadFromActiveStorage();
    showToast('已恢复为出厂默认配置');
  }, [reloadFromActiveStorage, syncThemeFromExternal, showToast]);

  const resetToFactorySeed = useCallback(async () => {
    const storage = getActiveStorage();
    await storage.clearLocalDefaultSnapshot();
    const seed = buildDefaultSeedPayload();
    await storage.importBackup(seed);
    await reloadFromActiveStorage();
    showToast('已清除自定义默认并恢复为初始出厂配置');
  }, [reloadFromActiveStorage, showToast]);

  const clearAllToEmpty = useCallback(async () => {
    await getActiveStorage().clearAllData();
    await reloadFromActiveStorage();
    showToast('已清空数据，可作为全新空白账本使用');
  }, [reloadFromActiveStorage, showToast]);

  const value = useMemo<AppContextValue>(
    () => ({
      loading,
      syncing,
      storageMode,
      serverHealth,
      browserLegacyCatCount,
      cats,
      foods,
      feedingPlans,
      weightRecords,
      catEvents,
      localDefaultSavedAt,
      showStarNudge,
      dismissStarNudge,
      toastMessage,
      showToast,
      refreshFromStorage,
      migrateBrowserDataToServer,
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
      syncing,
      storageMode,
      serverHealth,
      browserLegacyCatCount,
      cats,
      foods,
      feedingPlans,
      weightRecords,
      catEvents,
      localDefaultSavedAt,
      showStarNudge,
      dismissStarNudge,
      toastMessage,
      showToast,
      refreshFromStorage,
      migrateBrowserDataToServer,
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
