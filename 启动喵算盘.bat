@echo off
chcp 65001 >nul
title MeowBacus · 喵算盘（猫咪科学喂食量计算器）

set "NODE_DIR=%LOCALAPPDATA%\Programs\nodejs"
if exist "%NODE_DIR%\node.exe" (
    set "PATH=%NODE_DIR%;%PATH%"
)

cd /d "%~dp0"

echo ========================================================
echo   MeowBacus · 喵算盘（猫咪科学喂食量计算与成长追踪）
echo   正在启动本地服务（同时支持电脑与同一 Wi-Fi 手机访问）...
echo ========================================================
echo.

if not exist "node_modules" (
    echo [首次运行] 正在安装依赖...
    call npm.cmd install
)

start "" "http://localhost:5173"
call npm.cmd run dev
pause
