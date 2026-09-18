@echo off
chcp 65001 >nul
title Product Service Restart

set "SRV=D:\DICBSECSPBMA\server"
set "JAVA=D:\Java\jdk-22.0.2\bin\java.exe"
set "LOGDIR=%SRV%\logs"

if not exist "%LOGDIR%" mkdir "%LOGDIR%"

echo Restarting product-service (9003)...
start "Product-9003" "%JAVA%" -jar "%SRV%\care-service-product-service\target\care-service-product-service-1.0.0-SNAPSHOT.jar" > "%LOGDIR%\product-service.log" 2>&1

echo Started. Log: %LOGDIR%\product-service.log
