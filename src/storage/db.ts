import Dexie, { type EntityTable } from 'dexie';
import type {
  AppBackupPayload,
  CatEvent,
  CatProfile,
  FeedingPlan,
  FoodItem,
  WeightRecord,
} from '../types/models';

const LOCAL_DEFAULT_LS_KEY = 'cat_feeder_local_default_v1';

export interface AppMetaEntry {
  key: string;
  value: string;
}

class CatFeederDatabase extends Dexie {
  cats!: EntityTable<CatProfile, 'id'>;
  foods!: EntityTable<FoodItem, 'id'>;
  feedingPlans!: EntityTable<FeedingPlan, 'id'>;
  weightRecords!: EntityTable<WeightRecord, 'id'>;
  catEvents!: EntityTable<CatEvent, 'id'>;
  appMeta!: EntityTable<AppMetaEntry, 'key'>;

  constructor() {
    super('CatFeederLocalDB');
    this.version(1).stores({
      cats: 'id, name, birthday, createdAt',
      foods: 'id, brand, name, category, isActive',
      feedingPlans: 'id, &catId, primaryFoodId',
      weightRecords: 'id, catId, recordedDate, [catId+recordedDate]',
      catEvents: 'id, catId, eventDate, eventType',
      appMeta: 'key',
    });
  }
}

export const db = new CatFeederDatabase();

export interface LocalDefaultInfo {
  payload: AppBackupPayload;
  savedAt: string;
}

/**
 * 存储抽象接口 —— 当前默认实现为本地 IndexedDB (Dexie)，
 * 未来可扩展为云同步 / WebDAV / Capacitor SQLite / Tauri 文件存储而无需改动 UI。
 */
export interface StorageAdapter {
  loadAll(): Promise<{
    cats: CatProfile[];
    foods: FoodItem[];
    feedingPlans: FeedingPlan[];
    weightRecords: WeightRecord[];
    catEvents: CatEvent[];
  }>;
  isInitialized(): Promise<boolean>;
  markInitialized(): Promise<void>;
  saveCat(cat: CatProfile): Promise<void>;
  deleteCat(catId: string): Promise<void>;
  saveFood(food: FoodItem): Promise<void>;
  deleteFood(foodId: string): Promise<void>;
  saveFeedingPlan(plan: FeedingPlan): Promise<void>;
  saveWeightRecord(record: WeightRecord): Promise<void>;
  deleteWeightRecord(recordId: string): Promise<void>;
  saveCatEvent(event: CatEvent): Promise<void>;
  deleteCatEvent(eventId: string): Promise<void>;
  exportBackup(): Promise<AppBackupPayload>;
  importBackup(payload: AppBackupPayload): Promise<void>;
  clearAllData(): Promise<void>;
  saveLocalDefaultSnapshot(payload: AppBackupPayload): Promise<string>;
  getLocalDefaultSnapshot(): Promise<LocalDefaultInfo | null>;
  clearLocalDefaultSnapshot(): Promise<void>;
}

export const indexedDbStorage: StorageAdapter = {
  async loadAll() {
    const [cats, foods, feedingPlans, weightRecords, catEvents] =
      await Promise.all([
        db.cats.toArray(),
        db.foods.toArray(),
        db.feedingPlans.toArray(),
        db.weightRecords.toArray(),
        db.catEvents.toArray(),
      ]);

    cats.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    foods.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    weightRecords.sort((a, b) => a.recordedDate.localeCompare(b.recordedDate));
    catEvents.sort((a, b) => a.eventDate.localeCompare(b.eventDate));

    return { cats, foods, feedingPlans, weightRecords, catEvents };
  },

  async isInitialized() {
    const entry = await db.appMeta.get('initialized');
    return entry?.value === 'true';
  },

  async markInitialized() {
    await db.appMeta.put({ key: 'initialized', value: 'true' });
  },

  async saveCat(cat) {
    await db.cats.put(cat);
  },

  async deleteCat(catId) {
    await db.transaction(
      'rw',
      [db.cats, db.feedingPlans, db.weightRecords, db.catEvents],
      async () => {
        await db.cats.delete(catId);
        await db.feedingPlans.where('catId').equals(catId).delete();
        await db.weightRecords.where('catId').equals(catId).delete();
        await db.catEvents.where('catId').equals(catId).delete();
      }
    );
  },

  async saveFood(food) {
    await db.foods.put(food);
  },

  async deleteFood(foodId) {
    await db.foods.delete(foodId);
  },

  async saveFeedingPlan(plan) {
    await db.feedingPlans.put(plan);
  },

  async saveWeightRecord(record) {
    await db.weightRecords.put(record);
  },

  async deleteWeightRecord(recordId) {
    await db.weightRecords.delete(recordId);
  },

  async saveCatEvent(event) {
    await db.catEvents.put(event);
  },

  async deleteCatEvent(eventId) {
    await db.catEvents.delete(eventId);
  },

  async exportBackup(): Promise<AppBackupPayload> {
    const all = await this.loadAll();
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      appName: '喵算盘 · 猫咪科学喂食量计算器',
      ...all,
    };
  },

  async importBackup(payload: AppBackupPayload) {
    if (
      !payload ||
      !Array.isArray(payload.cats) ||
      !Array.isArray(payload.foods)
    ) {
      throw new Error('备份文件格式无效：缺少猫咪档案或猫粮数据。');
    }

    await db.transaction(
      'rw',
      [
        db.cats,
        db.foods,
        db.feedingPlans,
        db.weightRecords,
        db.catEvents,
        db.appMeta,
      ],
      async () => {
        await Promise.all([
          db.cats.clear(),
          db.foods.clear(),
          db.feedingPlans.clear(),
          db.weightRecords.clear(),
          db.catEvents.clear(),
        ]);

        if (payload.cats.length) await db.cats.bulkPut(payload.cats);
        if (payload.foods.length) await db.foods.bulkPut(payload.foods);
        if (payload.feedingPlans?.length)
          await db.feedingPlans.bulkPut(payload.feedingPlans);
        if (payload.weightRecords?.length)
          await db.weightRecords.bulkPut(payload.weightRecords);
        if (payload.catEvents?.length)
          await db.catEvents.bulkPut(payload.catEvents);

        await db.appMeta.put({ key: 'initialized', value: 'true' });
      }
    );
  },

  async clearAllData() {
    await db.transaction(
      'rw',
      [
        db.cats,
        db.foods,
        db.feedingPlans,
        db.weightRecords,
        db.catEvents,
        db.appMeta,
      ],
      async () => {
        await Promise.all([
          db.cats.clear(),
          db.foods.clear(),
          db.feedingPlans.clear(),
          db.weightRecords.clear(),
          db.catEvents.clear(),
        ]);
        await db.appMeta.put({ key: 'initialized', value: 'true' });
      }
    );
  },

  async saveLocalDefaultSnapshot(payload: AppBackupPayload): Promise<string> {
    const savedAt = new Date().toISOString();
    const record: LocalDefaultInfo = { payload, savedAt };
    const serialized = JSON.stringify(record);

    await db.appMeta.bulkPut([
      { key: 'localDefaultSnapshot', value: serialized },
      { key: 'localDefaultSavedAt', value: savedAt },
    ]);

    // 双重备份到 localStorage，防止 IndexedDB 意外清理时丢失本机默认快照
    try {
      localStorage.setItem(LOCAL_DEFAULT_LS_KEY, serialized);
    } catch {
      // ignore quota error
    }

    return savedAt;
  },

  async getLocalDefaultSnapshot(): Promise<LocalDefaultInfo | null> {
    try {
      const entry = await db.appMeta.get('localDefaultSnapshot');
      if (entry?.value) {
        const parsed = JSON.parse(entry.value) as LocalDefaultInfo;
        if (parsed?.payload && Array.isArray(parsed.payload.cats)) {
          return parsed;
        }
      }
    } catch {
      // fallback to localStorage
    }

    try {
      const lsVal = localStorage.getItem(LOCAL_DEFAULT_LS_KEY);
      if (lsVal) {
        const parsed = JSON.parse(lsVal) as LocalDefaultInfo;
        if (parsed?.payload && Array.isArray(parsed.payload.cats)) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }

    return null;
  },

  async clearLocalDefaultSnapshot(): Promise<void> {
    await db.appMeta.bulkDelete([
      'localDefaultSnapshot',
      'localDefaultSavedAt',
    ]);
    try {
      localStorage.removeItem(LOCAL_DEFAULT_LS_KEY);
    } catch {
      // ignore
    }
  },
};
