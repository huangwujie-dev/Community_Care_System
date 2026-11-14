@echo off
REM ============================================
REM  Start all services for DICBSECSPBMA project
REM  MySQL(3307) must be started beforehand.
REM ============================================
set JAVA=D:\Java\jdk-22.0.2\bin\java.exe
set BASE=D:\DICBSECSPBMA\server
set LOGDIR=%BASE%\logs
if not exist "%LOGDIR%" mkdir "%LOGDIR%"

echo [1/4] Starting Redis (6379)...
start "redis" /min cmd /c "cd /d D:\Redis\Redis-x64-3.2.100 && redis-server.exe"

echo [2/4] Starting Nacos (8848)...
start "nacos" /min cmd /c "cd /d D:\nacos && %JAVA% -Dnacos.standalone=true -jar target\nacos-server.jar"

echo Waiting 35s for Nacos to be ready...
timeout /t 35 /nobreak >nul

echo [3/4] Starting microservices (9001-9007) and Gateway (8080)...
REM user-service must start from project root so its relative upload/ dir lands at D:\DICBSECSPBMA\upload (avatars)
start "user-9001"       /min cmd /c "cd /d D:\DICBSECSPBMA && %JAVA% -jar server\care-user-service\target\care-user-service-1.0.0-SNAPSHOT.jar --server.port=9001 > %LOGDIR%\user-service.log 2>&1"
start "provider-9002"   /min cmd /c "cd /d %BASE%\care-provider-service       && %JAVA% -jar target\care-provider-service-1.0.0-SNAPSHOT.jar       --server.port=9002 > %LOGDIR%\provider-service.log 2>&1"
start "product-9003"    /min cmd /c "cd /d %BASE%\care-service-product-service && %JAVA% -jar target\care-service-product-service-1.0.0-SNAPSHOT.jar --server.port=9003 > %LOGDIR%\product-service.log 2>&1"
start "order-9004"      /min cmd /c "cd /d %BASE%\care-order-service          && %JAVA% -jar target\care-order-service-1.0.0-SNAPSHOT.jar          --server.port=9004 > %LOGDIR%\order-service.log 2>&1"
start "health-9005"     /min cmd /c "cd /d %BASE%\care-health-service         && %JAVA% -jar target\care-health-service-1.0.0-SNAPSHOT.jar         --server.port=9005 > %LOGDIR%\health-service.log 2>&1"
start "evaluation-9006" /min cmd /c "cd /d %BASE%\care-evaluation-service     && %JAVA% -jar target\care-evaluation-service-1.0.0-SNAPSHOT.jar     --server.port=9006 > %LOGDIR%\evaluation-service.log 2>&1"
start "notice-9007"     /min cmd /c "cd /d %BASE%\care-notice-service         && %JAVA% -jar target\care-notice-service-1.0.0-SNAPSHOT.jar         --server.port=9007 > %LOGDIR%\notice-service.log 2>&1"
start "gateway-8080"    /min cmd /c "cd /d %BASE%\care-gateway                && %JAVA% -jar target\care-gateway-1.0.0-SNAPSHOT.jar                --server.port=8080 > %LOGDIR%\gateway.log 2>&1"

echo Waiting 60s for services to register with Nacos...
timeout /t 60 /nobreak >nul

echo [4/4] Starting Web frontend (5173)...
start "web-admin" cmd /c "cd /d D:\DICBSECSPBMA\web && npm run dev"

echo.
echo All done!
echo   Gateway:   http://localhost:8080
echo   PC Admin:  http://localhost:5173
echo   Nacos:     http://localhost:8848/nacos
echo   MySQL 3307 / Redis 6379
echo.
pause
