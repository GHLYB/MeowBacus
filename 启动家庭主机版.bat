@echo off
chcp 65001 >nul
title MeowBacus · 喵算盘 家庭主机版 (SQLite 局域网同步)

set "NODE_DIR=%LOCALAPPDATA%\Programs\nodejs"
if exist "%NODE_DIR%\node.exe" (
    set "PATH=%NODE_DIR%;%PATH%"
)

cd /d "%~dp0"

if not exist "node_modules" (
    echo [首次运行] 正在安装前端构建依赖...
    call npm.cmd install
)

if not exist "dist\index.html" (
    echo [首次运行] 正在构建静态前端产物...
    call npm.cmd run build
)

set "PORT=3080"
echo 正在启动家庭主机 SQLite 服务（端口 %PORT%），请勿关闭此窗口...
start "" "http://localhost:%PORT%"
node server/index.mjs
pause
