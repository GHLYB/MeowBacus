#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -d "node_modules" ]; then
  echo "[MeowBacus] 首次运行，正在安装依赖..."
  npm install
fi

if [ ! -f "dist/index.html" ]; then
  echo "[MeowBacus] 首次运行，正在构建前端产物..."
  npm run build
fi

export PORT="${PORT:-3080}"
export DATA_DIR="${DATA_DIR:-$(pwd)/data}"

echo "[MeowBacus] 正在启动家庭主机 SQLite 服务 (PORT=${PORT}, DATA_DIR=${DATA_DIR})..."
exec node server/index.mjs
