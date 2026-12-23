@echo off
setlocal EnableExtensions
set "ORIG_CP="
for /f "tokens=2 delims=:" %%a in ('chcp') do for /f "tokens=1" %%b in ("%%a") do set "ORIG_CP=%%b"
chcp 65001 >nul
title MeowBacus - 喵算盘 SQLite 家庭主机版

cd /d "%~dp0"

rem 自动探测常见 Node.js 安装目录
if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
if exist "C:\Program Files\nodejs\node.exe" set "PATH=C:\Program Files\nodejs;%PATH%"

where node >nul 2>nul
if errorlevel 1 goto :no_node

if "%PORT%"=="" set "PORT=3080"

rem 使用 Node 原生 fetch 快速检测服务是否已在运行，避免重复双击报错且不引入 PowerShell 控制台冲突
node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3080) + '/api/health', { signal: AbortSignal.timeout(1000) }).then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))" >nul 2>nul
if not errorlevel 1 goto :already_running

if not exist "node_modules" goto :install_deps
:check_dist
if not exist "dist\index.html" goto :build_dist
:launch_server

echo [MeowBacus] 正在启动 SQLite 家庭主机服务（端口 %PORT%），请勿关闭此窗口...
if /i not "%MEOWBACUS_NO_BROWSER%"=="1" set "MEOWBACUS_OPEN_BROWSER=1"
rem 还原中文/东亚控制台原生代码页，避免旧版 conhost 在 65001 下出现 Node 中文重影和行首截断
if "%ORIG_CP%"=="936" chcp 936 >nul
if "%ORIG_CP%"=="950" chcp 950 >nul
if "%ORIG_CP%"=="932" chcp 932 >nul
if "%ORIG_CP%"=="949" chcp 949 >nul
node server/index.mjs
chcp 65001 >nul
echo.
echo [MeowBacus] 服务已停止。
pause
exit /b 0

:already_running
echo [MeowBacus] 检测到服务已在端口 %PORT% 运行，直接为你打开浏览器...
if /i not "%MEOWBACUS_NO_BROWSER%"=="1" start "" "http://localhost:%PORT%"
timeout /t 2 >nul
exit /b 0

:install_deps
echo [首次运行] 正在安装前端依赖...
call npm.cmd install
if errorlevel 1 goto :install_fail
goto :check_dist

:build_dist
echo [首次运行] 正在构建前端界面...
call npm.cmd run build
if errorlevel 1 goto :build_fail
goto :launch_server

:no_node
echo [错误] 未检测到 Node.js 环境！
echo 请前往 https://nodejs.org 安装 Node.js 22.5+ LTS 后重试。
echo.
pause
exit /b 1

:install_fail
echo [错误] 依赖安装失败，请检查网络连接后重试。
pause
exit /b 1

:build_fail
echo [错误] 前端构建失败，请检查上方错误日志。
pause
exit /b 1
