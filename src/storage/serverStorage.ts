import type {
  AppBackupPayload,
  AppPreferences,
  ServerHealthInfo,
} from '../types/models';
import type { LocalDefaultInfo, StorageAdapter } from './db';

async function apiRequest<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `服务器请求失败 (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) msg = body.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

/**
 * 探测当前站点是否存在 SQLite 家庭主机后端（900ms 快速超时，静态 PWA 部署下零阻塞）
 */
export async function probeServerHealth(): Promise<ServerHealthInfo | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 900);
  try {
    const res = await fetch('./api/health', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    const data = (await res.json()) as ServerHealthInfo;
    if (data?.ok && data?.mode === 'sqlite') {
      return data;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface ServerStateResponse {
  cats: AppBackupPayload['cats'];
  foods: AppBackupPayload['foods'];
  feedingPlans: AppBackupPayload['feedingPlans'];
  weightRecords: AppBackupPayload['weightRecords'];
  catEvents: AppBackupPayload['catEvents'];
  initialized: boolean;
  preferences: AppPreferences;
  localDefaultSavedAt: string | null;
}

export const serverStorage: StorageAdapter = {
  async loadAll() {
    const state = await apiRequest<ServerStateResponse>('./api/state', {
      cache: 'no-store',
    });
    return {
      cats: state.cats || [],
      foods: state.foods || [],
      feedingPlans: state.feedingPlans || [],
      weightRecords: state.weightRecords || [],
      catEvents: state.catEvents || [],
      preferences: state.preferences || { theme: 'dark' },
    };
  },

  async isInitialized() {
    const state = await apiRequest<ServerStateResponse>('./api/state', {
      cache: 'no-store',
    });
    return !!state.initialized;
  },

  async markInitialized() {
    await apiRequest('./api/initialized', { method: 'POST' });
  },

  async getPreferences() {
    const state = await apiRequest<ServerStateResponse>('./api/state', {
      cache: 'no-store',
    });
    return state.preferences || { theme: 'dark' };
  },

  async savePreferences(prefs) {
    await apiRequest('./api/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    });
  },

  async saveCat(cat) {
    await apiRequest(`./api/cats/${encodeURIComponent(cat.id)}`, {
      method: 'PUT',
      body: JSON.stringify(cat),
    });
  },

  async deleteCat(catId) {
    await apiRequest(`./api/cats/${encodeURIComponent(catId)}`, {
      method: 'DELETE',
    });
  },

  async saveFood(food) {
    await apiRequest(`./api/foods/${encodeURIComponent(food.id)}`, {
      method: 'PUT',
      body: JSON.stringify(food),
    });
  },

  async deleteFood(foodId) {
    await apiRequest(`./api/foods/${encodeURIComponent(foodId)}`, {
      method: 'DELETE',
    });
  },

  async saveFeedingPlan(plan) {
    await apiRequest(`./api/feeding-plans/${encodeURIComponent(plan.id)}`, {
      method: 'PUT',
      body: JSON.stringify(plan),
    });
  },

  async saveWeightRecord(record) {
    await apiRequest(`./api/weight-records/${encodeURIComponent(record.id)}`, {
      method: 'PUT',
      body: JSON.stringify(record),
    });
  },

  async deleteWeightRecord(recordId) {
    await apiRequest(`./api/weight-records/${encodeURIComponent(recordId)}`, {
      method: 'DELETE',
    });
  },

  async saveCatEvent(event) {
    await apiRequest(`./api/cat-events/${encodeURIComponent(event.id)}`, {
      method: 'PUT',
      body: JSON.stringify(event),
    });
  },

  async deleteCatEvent(eventId) {
    await apiRequest(`./api/cat-events/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
    });
  },

  async exportBackup() {
    return apiRequest<AppBackupPayload>('./api/backup', {
      cache: 'no-store',
    });
  },

  async importBackup(payload) {
    await apiRequest('./api/backup/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async clearAllData() {
    await apiRequest('./api/clear', { method: 'POST' });
  },

  async saveLocalDefaultSnapshot(payload) {
    const res = await apiRequest<{ ok: boolean; savedAt: string }>(
      './api/local-default/pin',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.savedAt;
  },

  async getLocalDefaultSnapshot(): Promise<LocalDefaultInfo | null> {
    const res = await apiRequest<{ snapshot: LocalDefaultInfo | null }>(
      './api/local-default',
      { cache: 'no-store' }
    );
    return res.snapshot ?? null;
  },

  async clearLocalDefaultSnapshot() {
    await apiRequest('./api/local-default', { method: 'DELETE' });
  },
};
