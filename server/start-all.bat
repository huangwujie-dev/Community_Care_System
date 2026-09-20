@echo off
chcp 65001 >nul
title YangLao Server Launcher

set "SRV=D:\DICBSECSPBMA\server"
set "JAVA=D:\Java\jdk-22.0.2\bin\java.exe"
set "LOGDIR=%SRV%\logs"

rem 清除可能被外部注入的端口环境变量，避免 Spring Boot 宽松绑定劫持 server.port
set "SERVER__PORT="
set "SERVER__HOST="
set "PORT="

if not exist "%LOGDIR%" mkdir "%LOGDIR%"

echo ============================================
echo   Care Community Server - Start All
echo ============================================
echo.

echo [1/8] Starting gateway (8080)...
start "Gateway-8080" "%JAVA%" -jar "%SRV%\care-gateway\target\care-gateway-1.0.0-SNAPSHOT.jar" --server.port=8080 > "%LOGDIR%\gateway.log" 2>&1
echo Waiting 15s for gateway...
ping -n 15 127.0.0.1 >nul

echo [2/8] Starting user-service (9001)...
start "User-9001" "%JAVA%" -jar "%SRV%\care-user-service\target\care-user-service-1.0.0-SNAPSHOT.jar" --server.port=9001 > "%LOGDIR%\user-service.log" 2>&1

echo [3/8] Starting provider-service (9002)...
start "Provider-9002" "%JAVA%" -jar "%SRV%\care-provider-service\target\care-provider-service-1.0.0-SNAPSHOT.jar" --server.port=9002 > "%LOGDIR%\provider-service.log" 2>&1

echo [4/8] Starting product-service (9003)...
start "Product-9003" "%JAVA%" -jar "%SRV%\care-service-product-service\target\care-service-product-service-1.0.0-SNAPSHOT.jar" --server.port=9003 > "%LOGDIR%\product-service.log" 2>&1

echo [5/8] Starting order-service (9004)...
start "Order-9004" "%JAVA%" -jar "%SRV%\care-order-service\target\care-order-service-1.0.0-SNAPSHOT.jar" --server.port=9004 > "%LOGDIR%\order-service.log" 2>&1

echo [6/8] Starting health-service (9005)...
start "Health-9005" "%JAVA%" -jar "%SRV%\care-health-service\target\care-health-service-1.0.0-SNAPSHOT.jar" --server.port=9005 > "%LOGDIR%\health-service.log" 2>&1

echo [7/8] Starting evaluation-service (9006)...
start "Eval-9006" "%JAVA%" -jar "%SRV%\care-evaluation-service\target\care-evaluation-service-1.0.0-SNAPSHOT.jar" --server.port=9006 > "%LOGDIR%\evaluation-service.log" 2>&1

echo [8/8] Starting notice-service (9007)...
start "Notice-9007" "%JAVA%" -jar "%SRV%\care-notice-service\target\care-notice-service-1.0.0-SNAPSHOT.jar" --server.port=9007 > "%LOGDIR%\notice-service.log" 2>&1

echo.
echo ============================================
echo   Waiting 30s for all services...
echo ============================================
ping -n 30 127.0.0.1 >nul

echo.
echo ============================================
echo   Checking port status...
echo ============================================
netstat -ano | findstr "8080 9001 9002 9003 9004 9005 9006 9007" | findstr "LISTENING"

echo.
echo ============================================
echo   All 8 services started
echo   Gateway:   http://localhost:8080
echo   User:      http://localhost:9001
echo   Provider:  http://localhost:9002
echo   Product:   http://localhost:9003
echo   Order:     http://localhost:9004
echo   Health:    http://localhost:9005
echo   Eval:      http://localhost:9006
echo   Notice:    http://localhost:9007
echo.
echo   Logs: %LOGDIR%
echo ============================================
echo.
pause