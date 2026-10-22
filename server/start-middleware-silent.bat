@echo off
REM 静默启动中间件（Redis + Nacos），不弹出服务终端窗口。
REM 双击本文件只会有一闪而过的黑框；要完全无窗口，改用命令行执行：
REM   powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0start-middleware-silent.ps1"
powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0start-middleware-silent.ps1"
