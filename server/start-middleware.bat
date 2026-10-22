@echo off
REM ============================================================
REM  Start ONLY the middleware needed when running services from IDEA.
REM  (start-all.bat starts middleware + all 8 jars; use THIS one with IDEA,
REM   otherwise port 8080/9001-9007 will conflict.)
REM
REM  Prerequisite: MySQL8.0.4 (port 3307) is a Windows service, already running.
REM ============================================================
set JAVA=D:\Java\jdk-22.0.2\bin\java.exe
set REDIS_DIR=D:\Redis\Redis-x64-3.2.100
set NACOS_DIR=D:\nacos

echo [1/2] Starting Redis (6379)...
start "redis-6379" /min cmd /c "cd /d %REDIS_DIR% && redis-server.exe"

echo [2/2] Starting Nacos standalone (8848)...
REM -Dnacos.home and --server.port are BOTH required:
REM   without nacos.home Nacos falls back to %USERPROFILE%\nacos (no conf/ there) and
REM   picks a RANDOM port (seen: 34249) instead of 8848 -> services cannot find it.
start "nacos-8848" /min cmd /c "cd /d %NACOS_DIR% && %JAVA% -Dnacos.standalone=true -Dnacos.home=%NACOS_DIR% -jar target\nacos-server.jar --server.port=8848"

echo.
echo Waiting 30s for Nacos to be ready...
timeout /t 30 /nobreak >nul

echo.
echo Middleware ready:
echo   MySQL  localhost:3307   (Windows service MySQL8.0.4)
echo   Redis  localhost:6379
echo   Nacos  http://localhost:8848/nacos   (nacos / nacos)
echo.
echo Now open IDEA and run "All Backend (IDEA)", or run the 8 configs one by one.
echo.
pause
