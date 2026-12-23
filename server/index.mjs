import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SqliteCatStore } from './sqliteStore.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const MAX_BODY_BYTES = 10 * 1024 * 1024; // 10 MB

export function getLanIpv4Addresses() {
  const nets = os.networkInterfaces();
  const result = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        result.push(net.address);
      }
    }
  }
  return Array.from(new Set(result));
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('请求体过大（超过 10MB 限制）'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON 请求格式无效'));
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(req, res, distDir, pathname) {
  if (!fs.existsSync(distDir)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(
      '前端尚未构建（缺少 dist 目录）。请先执行 npm run build 后重启服务。'
    );
    return;
  }

  const safePath = pathname === '/' ? '/index.html' : pathname;
  let filePath = path.resolve(distDir, '.' + safePath);

  // 防止路径穿越
  if (!filePath.startsWith(path.resolve(distDir))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // SPA 回退到 index.html
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const isImmutableAsset =
    pathname.startsWith('/assets/') && ext !== '.html';

  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': isImmutableAsset
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  fs.createReadStream(filePath).pipe(res);
}

export function createMeowBacusServer(options = {}) {
  const dataDir =
    options.dataDir || process.env.DATA_DIR || path.join(PROJECT_ROOT, 'data');
  const distDir =
    options.distDir || process.env.DIST_DIR || path.join(PROJECT_ROOT, 'dist');
  const port = Number(options.port ?? process.env.PORT ?? 3080);

  const store = new SqliteCatStore(dataDir);

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);
    const method = req.method || 'GET';

    try {
      if (pathname.startsWith('/api/')) {
        // 健康检查与局域网信息
        if (pathname === '/api/health' && method === 'GET') {
          const actualPort = server.address()?.port || port;
          const lanUrls = getLanIpv4Addresses().map(
            (ip) => `http://${ip}:${actualPort}`
          );
          return sendJson(res, 200, {
            ok: true,
            mode: 'sqlite',
            version: '1.1.0',
            dbFile: store.dbPath,
            lanUrls,
            serverTime: new Date().toISOString(),
          });
        }

        if (pathname === '/api/state' && method === 'GET') {
          return sendJson(res, 200, store.loadState());
        }

        if (pathname === '/api/initialized' && method === 'POST') {
          store.markInitialized();
          return sendJson(res, 200, { ok: true });
        }

        if (pathname === '/api/preferences' && method === 'PUT') {
          const body = await readJsonBody(req);
          const preferences = store.setPreferences(body);
          return sendJson(res, 200, { ok: true, preferences });
        }

        // Cats
        if (pathname.startsWith('/api/cats/')) {
          const id = pathname.slice('/api/cats/'.length);
          if (method === 'PUT') {
            const cat = await readJsonBody(req);
            store.saveCat({ ...cat, id: cat.id || id });
            return sendJson(res, 200, { ok: true });
          }
          if (method === 'DELETE') {
            store.deleteCat(id);
            return sendJson(res, 200, { ok: true });
          }
        }

        // Foods
        if (pathname.startsWith('/api/foods/')) {
          const id = pathname.slice('/api/foods/'.length);
          if (method === 'PUT') {
            const food = await readJsonBody(req);
            store.saveFood({ ...food, id: food.id || id });
            return sendJson(res, 200, { ok: true });
          }
          if (method === 'DELETE') {
            store.deleteFood(id);
            return sendJson(res, 200, { ok: true });
          }
        }

        // Feeding plans
        if (pathname.startsWith('/api/feeding-plans/') && method === 'PUT') {
          const id = pathname.slice('/api/feeding-plans/'.length);
          const plan = await readJsonBody(req);
          store.saveFeedingPlan({ ...plan, id: plan.id || id });
          return sendJson(res, 200, { ok: true });
        }

        // Weight records
        if (pathname.startsWith('/api/weight-records/')) {
          const id = pathname.slice('/api/weight-records/'.length);
          if (method === 'PUT') {
            const record = await readJsonBody(req);
            store.saveWeightRecord({ ...record, id: record.id || id });
            return sendJson(res, 200, { ok: true });
          }
          if (method === 'DELETE') {
            store.deleteWeightRecord(id);
            return sendJson(res, 200, { ok: true });
          }
        }

        // Cat events
        if (pathname.startsWith('/api/cat-events/')) {
          const id = pathname.slice('/api/cat-events/'.length);
          if (method === 'PUT') {
            const evt = await readJsonBody(req);
            store.saveCatEvent({ ...evt, id: evt.id || id });
            return sendJson(res, 200, { ok: true });
          }
          if (method === 'DELETE') {
            store.deleteCatEvent(id);
            return sendJson(res, 200, { ok: true });
          }
        }

        // Full backup export / import
        if (pathname === '/api/backup' && method === 'GET') {
          return sendJson(res, 200, store.exportBackup());
        }

        if (pathname === '/api/backup/import' && method === 'POST') {
          const payload = await readJsonBody(req);
          store.importBackup(payload);
          return sendJson(res, 200, { ok: true });
        }

        // Local default snapshot
        if (pathname === '/api/local-default' && method === 'GET') {
          return sendJson(res, 200, {
            snapshot: store.getLocalDefaultSnapshot(),
          });
        }

        if (pathname === '/api/local-default/pin' && method === 'POST') {
          const body = await readJsonBody(req);
          const payload =
            body && Array.isArray(body.cats) ? body : store.exportBackup();
          const savedAt = store.saveLocalDefaultSnapshot(payload);
          return sendJson(res, 200, { ok: true, savedAt });
        }

        if (pathname === '/api/local-default' && method === 'DELETE') {
          store.clearLocalDefaultSnapshot();
          return sendJson(res, 200, { ok: true });
        }

        // Clear all
        if (pathname === '/api/clear' && method === 'POST') {
          store.clearAllData();
          return sendJson(res, 200, { ok: true });
        }

        return sendJson(res, 404, { error: `未知接口: ${method} ${pathname}` });
      }

      // 静态资源托管
      if (method === 'GET' || method === 'HEAD') {
        return serveStaticFile(req, res, distDir, pathname);
      }

      res.writeHead(405);
      res.end('Method Not Allowed');
    } catch (err) {
      console.error('[MeowBacus Server Error]', err);
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : '服务器内部错误',
      });
    }
  });

  return {
    server,
    store,
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          store.close();
          resolve();
        });
      }),
  };
}

function openBrowserUrl(url) {
  try {
    let child;
    if (process.platform === 'win32') {
      child = spawn('cmd.exe', ['/c', 'start', '', url], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
    } else if (process.platform === 'darwin') {
      child = spawn('open', [url], { detached: true, stdio: 'ignore' });
    } else {
      child = spawn('xdg-open', [url], { detached: true, stdio: 'ignore' });
    }
    child.unref();
  } catch {
    // 忽略无桌面环境下的打开失败
  }
}

// 直接运行时启动服务
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  const host = process.env.HOST || '0.0.0.0';
  const port = Number(process.env.PORT || 3080);
  const { server, store, close } = createMeowBacusServer({ port });

  server.listen(port, host, () => {
    const lanIps = getLanIpv4Addresses();
    const bannerLines = [
      '============================================================',
      '  MeowBacus - 喵算盘 家庭主机版 (SQLite 局域网实时同步)',
      '============================================================',
      `  SQLite 数据库 : ${store.dbPath}`,
      `  本机访问地址  : http://localhost:${port}`,
      ...lanIps.map((ip) => `  局域网手机访问: http://${ip}:${port}`),
      '  安全提示      : 仅建议在家庭局域网内使用，请勿无鉴权暴露公网',
      '============================================================',
    ];
    process.stdout.write(`\n${bannerLines.join('\n')}\n\n`);

    if (process.env.MEOWBACUS_OPEN_BROWSER === '1') {
      openBrowserUrl(`http://localhost:${port}`);
    }
  });

  const shutdown = async () => {
    console.log('\n[MeowBacus] 正在安全关闭 SQLite 数据库与服务...');
    await close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
