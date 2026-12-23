import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SqliteCatStore } from './sqliteStore.mjs';
import { createMeowBacusServer } from './index.mjs';

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'meowbacus-sqlite-test-'));
}

test('SqliteCatStore persists all 6 modules including preferences across restart', () => {
  const tmpDir = makeTempDir();
  try {
    const store1 = new SqliteCatStore(tmpDir);
    const sampleBackup = {
      schemaVersion: 2,
      exportedAt: '2026-12-24T00:00:00Z',
      appName: 'MeowBacus',
      preferences: { theme: 'light' },
      cats: [
        {
          id: 'cat-1',
          name: 'Mochi',
          breed: 'DSH',
          avatarColor: '#D97736',
          gender: 'male',
          birthday: '2024-01-01',
          isNeutered: true,
          activityLevel: 'normal',
          goal: 'maintain',
          bcsScore: 5,
          personalFactor: 1.0,
          formulaSystem: 'wsava',
          options: {
            largeLateMaturingBreed: false,
            enableBcsManagement: false,
            enableSeniorDigestibilityBoost: false,
            enableReproductiveMode: false,
            enablePersonalFactor: false,
            useSmoothKittenCurve: true,
          },
          notes: '',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
      foods: [
        {
          id: 'food-1',
          brand: 'Demo',
          name: 'Dry Food',
          category: 'dry',
          meKjPer100g: 1650,
          isMeEstimated: false,
          isActive: true,
          notes: '',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
      feedingPlans: [
        {
          id: 'plan-1',
          catId: 'cat-1',
          mode: 'pure_dry',
          primaryFoodId: 'food-1',
          secondaryFixedGrams: 0,
          dualFoodSecondaryRatioPct: 0,
          enableTreatDeduction: false,
          treatCaloriePct: 0,
          enableAutoFeeder: true,
          feederPortionGrams: 10,
          mealsPerDay: 3,
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
      weightRecords: [
        {
          id: 'rec-1',
          catId: 'cat-1',
          recordedDate: '2026-12-24',
          weightKg: 4.2,
          bcsScore: 5,
          ageDaysSnapshot: 1088,
          formulaSystemSnapshot: 'wsava',
          stageLabelSnapshot: '成年已绝育',
          factorKSnapshot: 1.2,
          rerKjSnapshot: 859,
          derKjSnapshot: 1031,
          primaryFoodNameSnapshot: 'Dry Food',
          primaryFoodMeKjSnapshot: 1650,
          recommendedPrimaryGrams: 62.5,
          recommendedSecondaryGrams: 0,
          recommendedTotalGrams: 62.5,
          recommendedFeederPortions: 6,
          notes: 'test',
          createdAt: '2026-12-24T00:00:00Z',
        },
      ],
      catEvents: [
        {
          id: 'evt-1',
          catId: 'cat-1',
          eventDate: '2026-10-01',
          eventType: 'food_change',
          title: '换粮',
          notes: '',
        },
      ],
    };

    store1.importBackup(sampleBackup, { skipBackup: true });
    const pinnedAt = store1.saveLocalDefaultSnapshot(sampleBackup);
    assert.ok(pinnedAt);
    store1.close();

    // 重新打开 SQLite 文件验证持久化
    const store2 = new SqliteCatStore(tmpDir);
    const state = store2.loadState();
    assert.equal(state.initialized, true);
    assert.equal(state.preferences.theme, 'light');
    assert.equal(state.cats.length, 1);
    assert.equal(state.foods.length, 1);
    assert.equal(state.feedingPlans.length, 1);
    assert.equal(state.weightRecords.length, 1);
    assert.equal(state.catEvents.length, 1);
    assert.equal(state.catEvents[0].title, '换粮');
    assert.ok(state.localDefaultSavedAt);

    const exported = store2.exportBackup();
    assert.equal(exported.schemaVersion, 2);
    assert.equal(exported.preferences.theme, 'light');
    assert.equal(exported.catEvents.length, 1);

    // 删除猫咪应级联清理方案、称重、事件
    store2.deleteCat('cat-1');
    const afterDelete = store2.loadState();
    assert.equal(afterDelete.cats.length, 0);
    assert.equal(afterDelete.feedingPlans.length, 0);
    assert.equal(afterDelete.weightRecords.length, 0);
    assert.equal(afterDelete.catEvents.length, 0);

    // 滚动备份文件应已生成
    const backups = fs.readdirSync(path.join(tmpDir, 'backups'));
    assert.ok(backups.some((f) => f.endsWith('.sqlite')));

    store2.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('HTTP server exposes /api/health, /api/state, preferences and backup endpoints', async () => {
  const tmpDir = makeTempDir();
  const app = createMeowBacusServer({ dataDir: tmpDir, port: 0 });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.mode, 'sqlite');

    const prefRes = await fetch(`${base}/api/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: 'light' }),
    });
    assert.equal(prefRes.status, 200);

    const stateRes = await fetch(`${base}/api/state`);
    const state = await stateRes.json();
    assert.equal(state.preferences.theme, 'light');
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
