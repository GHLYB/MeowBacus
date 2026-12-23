import fs from 'node:fs';
import path from 'node:path';

let DatabaseSync;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch (err) {
  console.error(
    '\n[MeowBacus] 当前 Node.js 版本不支持内置 node:sqlite 模块。\n' +
      '请升级至 Node.js 22.5+ (LTS)，或直接使用项目自带的 Docker Compose 启动！\n'
  );
  throw err;
}

const MAX_ROLLING_BACKUPS = 14;

function parseJsonSafe(str, fallback = null) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export class SqliteCatStore {
  constructor(dataDir) {
    this.dataDir = path.resolve(dataDir);
    this.backupsDir = path.join(this.dataDir, 'backups');
    this.dbPath = path.join(this.dataDir, 'meowbacus.sqlite');

    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.backupsDir, { recursive: true });

    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');

    this._initSchema();
    this._lastDailyBackupDate = null;
  }

  _initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cats (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        breed TEXT NOT NULL DEFAULT '',
        birthday TEXT NOT NULL,
        is_neutered INTEGER NOT NULL DEFAULT 0,
        formula_system TEXT NOT NULL DEFAULT 'wsava',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS foods (
        id TEXT PRIMARY KEY,
        brand TEXT NOT NULL DEFAULT '',
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'dry',
        me_kj_per_100g REAL NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS feeding_plans (
        id TEXT PRIMARY KEY,
        cat_id TEXT NOT NULL UNIQUE,
        mode TEXT NOT NULL DEFAULT 'pure_dry',
        primary_food_id TEXT NOT NULL DEFAULT '',
        enable_auto_feeder INTEGER NOT NULL DEFAULT 1,
        feeder_portion_grams REAL NOT NULL DEFAULT 10,
        updated_at TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS weight_records (
        id TEXT PRIMARY KEY,
        cat_id TEXT NOT NULL,
        recorded_date TEXT NOT NULL,
        weight_kg REAL NOT NULL,
        bcs_score INTEGER NOT NULL DEFAULT 5,
        recommended_total_grams REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_weight_records_cat_date
        ON weight_records(cat_id, recorded_date);

      CREATE TABLE IF NOT EXISTS cat_events (
        id TEXT PRIMARY KEY,
        cat_id TEXT NOT NULL,
        event_date TEXT NOT NULL,
        event_type TEXT NOT NULL DEFAULT 'other',
        title TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_cat_events_cat_date
        ON cat_events(cat_id, event_date);

      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
  }

  _withTransaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  }

  _getMeta(key) {
    const row = this.db
      .prepare('SELECT value FROM app_meta WHERE key = ?')
      .get(key);
    return row ? String(row.value) : null;
  }

  _setMeta(key, value) {
    this.db
      .prepare(
        'INSERT INTO app_meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .run(key, String(value));
  }

  _deleteMeta(key) {
    this.db.prepare('DELETE FROM app_meta WHERE key = ?').run(key);
  }

  /**
   * 生成一致的 SQLite 滚动备份（使用 SQLite 原生 VACUUM INTO，WAL 模式下完全安全）
   */
  createRollingBackup(tag = 'auto') {
    try {
      const hasCats = this.db
        .prepare('SELECT COUNT(*) AS cnt FROM cats')
        .get()?.cnt;
      if (!hasCats) return null;

      const stamp = new Date()
        .toISOString()
        .replace(/[:.]/g, '-')
        .slice(0, 19);
      const filename = `meowbacus-${tag}-${stamp}.sqlite`;
      const targetPath = path.join(this.backupsDir, filename);
      if (fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
      const escaped = targetPath.replace(/'/g, "''");
      this.db.exec(`VACUUM INTO '${escaped}'`);

      // 清理旧备份，仅保留最近 MAX_ROLLING_BACKUPS 份
      const files = fs
        .readdirSync(this.backupsDir)
        .filter((f) => f.endsWith('.sqlite'))
        .sort();
      while (files.length > MAX_ROLLING_BACKUPS) {
        const oldest = files.shift();
        if (oldest) {
          fs.rmSync(path.join(this.backupsDir, oldest), { force: true });
        }
      }
      return targetPath;
    } catch (err) {
      console.warn('[MeowBacus] 滚动备份跳过:', err?.message || err);
      return null;
    }
  }

  _maybeDailyBackup() {
    const today = new Date().toISOString().slice(0, 10);
    if (this._lastDailyBackupDate !== today) {
      this._lastDailyBackupDate = today;
      this.createRollingBackup('daily');
    }
  }

  loadState() {
    const cats = this.db
      .prepare('SELECT payload_json FROM cats ORDER BY created_at ASC')
      .all()
      .map((r) => parseJsonSafe(r.payload_json))
      .filter(Boolean);

    const foods = this.db
      .prepare('SELECT payload_json FROM foods ORDER BY created_at ASC')
      .all()
      .map((r) => parseJsonSafe(r.payload_json))
      .filter(Boolean);

    const feedingPlans = this.db
      .prepare('SELECT payload_json FROM feeding_plans')
      .all()
      .map((r) => parseJsonSafe(r.payload_json))
      .filter(Boolean);

    const weightRecords = this.db
      .prepare(
        'SELECT payload_json FROM weight_records ORDER BY recorded_date ASC'
      )
      .all()
      .map((r) => parseJsonSafe(r.payload_json))
      .filter(Boolean);

    const catEvents = this.db
      .prepare('SELECT payload_json FROM cat_events ORDER BY event_date ASC')
      .all()
      .map((r) => parseJsonSafe(r.payload_json))
      .filter(Boolean);

    const initialized = this._getMeta('initialized') === 'true';
    const rawTheme = this._getMeta('theme');
    const theme = rawTheme === 'light' ? 'light' : 'dark';
    const localDefaultSavedAt = this._getMeta('localDefaultSavedAt');

    return {
      cats,
      foods,
      feedingPlans,
      weightRecords,
      catEvents,
      initialized,
      preferences: { theme },
      localDefaultSavedAt,
    };
  }

  markInitialized() {
    this._setMeta('initialized', 'true');
  }

  setPreferences(prefs) {
    if (prefs && (prefs.theme === 'dark' || prefs.theme === 'light')) {
      this._setMeta('theme', prefs.theme);
    }
    return { theme: this._getMeta('theme') === 'light' ? 'light' : 'dark' };
  }

  saveCat(cat) {
    this._maybeDailyBackup();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO cats (id, name, breed, birthday, is_neutered, formula_system, created_at, updated_at, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           breed = excluded.breed,
           birthday = excluded.birthday,
           is_neutered = excluded.is_neutered,
           formula_system = excluded.formula_system,
           updated_at = excluded.updated_at,
           payload_json = excluded.payload_json`
      )
      .run(
        cat.id,
        cat.name || '',
        cat.breed || '',
        cat.birthday || '',
        cat.isNeutered ? 1 : 0,
        cat.formulaSystem || 'wsava',
        cat.createdAt || now,
        cat.updatedAt || now,
        JSON.stringify(cat)
      );
  }

  deleteCat(catId) {
    this.createRollingBackup('before-delete-cat');
    this._withTransaction(() => {
      this.db.prepare('DELETE FROM cats WHERE id = ?').run(catId);
      this.db.prepare('DELETE FROM feeding_plans WHERE cat_id = ?').run(catId);
      this.db.prepare('DELETE FROM weight_records WHERE cat_id = ?').run(catId);
      this.db.prepare('DELETE FROM cat_events WHERE cat_id = ?').run(catId);
    });
  }

  saveFood(food) {
    this._maybeDailyBackup();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO foods (id, brand, name, category, me_kj_per_100g, is_active, created_at, updated_at, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           brand = excluded.brand,
           name = excluded.name,
           category = excluded.category,
           me_kj_per_100g = excluded.me_kj_per_100g,
           is_active = excluded.is_active,
           updated_at = excluded.updated_at,
           payload_json = excluded.payload_json`
      )
      .run(
        food.id,
        food.brand || '',
        food.name || '',
        food.category || 'dry',
        Number(food.meKjPer100g) || 0,
        food.isActive ? 1 : 0,
        food.createdAt || now,
        food.updatedAt || now,
        JSON.stringify(food)
      );
  }

  deleteFood(foodId) {
    this.db.prepare('DELETE FROM foods WHERE id = ?').run(foodId);
  }

  saveFeedingPlan(plan) {
    this._maybeDailyBackup();
    const now = new Date().toISOString();
    this._withTransaction(() => {
      // 同一 cat_id 只保留一份喂养方案
      this.db
        .prepare('DELETE FROM feeding_plans WHERE cat_id = ? AND id != ?')
        .run(plan.catId, plan.id);
      this.db
        .prepare(
          `INSERT INTO feeding_plans (id, cat_id, mode, primary_food_id, enable_auto_feeder, feeder_portion_grams, updated_at, payload_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             cat_id = excluded.cat_id,
             mode = excluded.mode,
             primary_food_id = excluded.primary_food_id,
             enable_auto_feeder = excluded.enable_auto_feeder,
             feeder_portion_grams = excluded.feeder_portion_grams,
             updated_at = excluded.updated_at,
             payload_json = excluded.payload_json`
        )
        .run(
          plan.id,
          plan.catId,
          plan.mode || 'pure_dry',
          plan.primaryFoodId || '',
          plan.enableAutoFeeder ? 1 : 0,
          Number(plan.feederPortionGrams) || 10,
          plan.updatedAt || now,
          JSON.stringify(plan)
        );
    });
  }

  saveWeightRecord(record) {
    this._maybeDailyBackup();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO weight_records (id, cat_id, recorded_date, weight_kg, bcs_score, recommended_total_grams, created_at, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           cat_id = excluded.cat_id,
           recorded_date = excluded.recorded_date,
           weight_kg = excluded.weight_kg,
           bcs_score = excluded.bcs_score,
           recommended_total_grams = excluded.recommended_total_grams,
           payload_json = excluded.payload_json`
      )
      .run(
        record.id,
        record.catId,
        record.recordedDate,
        Number(record.weightKg) || 0,
        Number(record.bcsScore) || 5,
        Number(record.recommendedTotalGrams) || 0,
        record.createdAt || now,
        JSON.stringify(record)
      );
  }

  deleteWeightRecord(recordId) {
    this.db.prepare('DELETE FROM weight_records WHERE id = ?').run(recordId);
  }

  saveCatEvent(event) {
    this._maybeDailyBackup();
    this.db
      .prepare(
        `INSERT INTO cat_events (id, cat_id, event_date, event_type, title, payload_json)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           cat_id = excluded.cat_id,
           event_date = excluded.event_date,
           event_type = excluded.event_type,
           title = excluded.title,
           payload_json = excluded.payload_json`
      )
      .run(
        event.id,
        event.catId,
        event.eventDate,
        event.eventType || 'other',
        event.title || '',
        JSON.stringify(event)
      );
  }

  deleteCatEvent(eventId) {
    this.db.prepare('DELETE FROM cat_events WHERE id = ?').run(eventId);
  }

  exportBackup() {
    const state = this.loadState();
    return {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      appName: 'MeowBacus · 喵算盘',
      preferences: state.preferences,
      cats: state.cats,
      foods: state.foods,
      feedingPlans: state.feedingPlans,
      weightRecords: state.weightRecords,
      catEvents: state.catEvents,
    };
  }

  importBackup(payload, options = {}) {
    if (
      !payload ||
      !Array.isArray(payload.cats) ||
      !Array.isArray(payload.foods)
    ) {
      throw new Error('备份文件格式无效：缺少猫咪档案或猫粮数据。');
    }

    if (!options.skipBackup) {
      this.createRollingBackup('before-import');
    }

    const now = new Date().toISOString();
    this._withTransaction(() => {
      this.db.exec(`
        DELETE FROM cats;
        DELETE FROM foods;
        DELETE FROM feeding_plans;
        DELETE FROM weight_records;
        DELETE FROM cat_events;
      `);

      const insCat = this.db.prepare(
        `INSERT INTO cats (id, name, breed, birthday, is_neutered, formula_system, created_at, updated_at, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const c of payload.cats) {
        insCat.run(
          c.id,
          c.name || '',
          c.breed || '',
          c.birthday || '',
          c.isNeutered ? 1 : 0,
          c.formulaSystem || 'wsava',
          c.createdAt || now,
          c.updatedAt || now,
          JSON.stringify(c)
        );
      }

      const insFood = this.db.prepare(
        `INSERT INTO foods (id, brand, name, category, me_kj_per_100g, is_active, created_at, updated_at, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const f of payload.foods) {
        insFood.run(
          f.id,
          f.brand || '',
          f.name || '',
          f.category || 'dry',
          Number(f.meKjPer100g) || 0,
          f.isActive ? 1 : 0,
          f.createdAt || now,
          f.updatedAt || now,
          JSON.stringify(f)
        );
      }

      const insPlan = this.db.prepare(
        `INSERT INTO feeding_plans (id, cat_id, mode, primary_food_id, enable_auto_feeder, feeder_portion_grams, updated_at, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const p of payload.feedingPlans || []) {
        insPlan.run(
          p.id,
          p.catId,
          p.mode || 'pure_dry',
          p.primaryFoodId || '',
          p.enableAutoFeeder ? 1 : 0,
          Number(p.feederPortionGrams) || 10,
          p.updatedAt || now,
          JSON.stringify(p)
        );
      }

      const insRec = this.db.prepare(
        `INSERT INTO weight_records (id, cat_id, recorded_date, weight_kg, bcs_score, recommended_total_grams, created_at, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const r of payload.weightRecords || []) {
        insRec.run(
          r.id,
          r.catId,
          r.recordedDate,
          Number(r.weightKg) || 0,
          Number(r.bcsScore) || 5,
          Number(r.recommendedTotalGrams) || 0,
          r.createdAt || now,
          JSON.stringify(r)
        );
      }

      const insEvt = this.db.prepare(
        `INSERT INTO cat_events (id, cat_id, event_date, event_type, title, payload_json)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      for (const e of payload.catEvents || []) {
        insEvt.run(
          e.id,
          e.catId,
          e.eventDate,
          e.eventType || 'other',
          e.title || '',
          JSON.stringify(e)
        );
      }

      if (
        payload.preferences &&
        (payload.preferences.theme === 'dark' ||
          payload.preferences.theme === 'light')
      ) {
        this._setMeta('theme', payload.preferences.theme);
      }

      this._setMeta('initialized', 'true');
    });
  }

  saveLocalDefaultSnapshot(payload) {
    const savedAt = new Date().toISOString();
    const record = { payload, savedAt };
    this._withTransaction(() => {
      this._setMeta('localDefaultSnapshot', JSON.stringify(record));
      this._setMeta('localDefaultSavedAt', savedAt);
    });
    this.createRollingBackup('pinned-default');
    return savedAt;
  }

  getLocalDefaultSnapshot() {
    const raw = this._getMeta('localDefaultSnapshot');
    if (!raw) return null;
    const parsed = parseJsonSafe(raw);
    if (parsed?.payload && Array.isArray(parsed.payload.cats)) {
      return parsed;
    }
    return null;
  }

  clearLocalDefaultSnapshot() {
    this._withTransaction(() => {
      this._deleteMeta('localDefaultSnapshot');
      this._deleteMeta('localDefaultSavedAt');
    });
  }

  clearAllData() {
    this.createRollingBackup('before-clear');
    this._withTransaction(() => {
      this.db.exec(`
        DELETE FROM cats;
        DELETE FROM foods;
        DELETE FROM feeding_plans;
        DELETE FROM weight_records;
        DELETE FROM cat_events;
      `);
      this._setMeta('initialized', 'true');
    });
  }

  close() {
    this.db.close();
  }
}
