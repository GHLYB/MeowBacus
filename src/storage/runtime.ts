import type { ServerHealthInfo, StorageMode } from '../types/models';
import { indexedDbStorage, type StorageAdapter } from './db';
import { probeServerHealth, serverStorage } from './serverStorage';

let activeStorage: StorageAdapter = indexedDbStorage;
let activeMode: StorageMode = 'indexeddb_local';
let activeHealth: ServerHealthInfo | null = null;
let detectPromise: Promise<{
  storage: StorageAdapter;
  mode: StorageMode;
  health: ServerHealthInfo | null;
}> | null = null;

/**
 * 启动时自动探测运行环境：
 * - 若检测到家庭主机 SQLite 后端 (/api/health) -> 自动切换为 serverStorage（硬盘落盘 + 局域网多端同步）
 * - 否则 -> 静默回落为 indexedDbStorage（纯前端离线 PWA 便携模式）
 */
export function detectAndSelectStorage() {
  if (!detectPromise) {
    detectPromise = (async () => {
      const health = await probeServerHealth();
      if (health) {
        activeStorage = serverStorage;
        activeMode = 'sqlite_server';
        activeHealth = health;
      } else {
        activeStorage = indexedDbStorage;
        activeMode = 'indexeddb_local';
        activeHealth = null;
      }
      return {
        storage: activeStorage,
        mode: activeMode,
        health: activeHealth,
      };
    })();
  }
  return detectPromise;
}

export function getActiveStorage(): StorageAdapter {
  return activeStorage;
}

export function getStorageMode(): StorageMode {
  return activeMode;
}

export function getServerHealthInfo(): ServerHealthInfo | null {
  return activeHealth;
}
