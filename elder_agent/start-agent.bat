@echo off
REM ============================================================
REM  Start the smart assistant (Python agent) on port 9010.
REM
REM  Prerequisites:
REM    1. MySQL 3307 / Redis 6379 / Nacos 8848 are up   (server\start-middleware.bat)
REM    2. Gateway 8080 is up                            (IDEA or start-all.bat)
REM       The agent calls business APIs THROUGH the gateway, so it will
REM       answer "service unavailable" if 8080 is not listening.
REM    3. dependencies installed:
REM         pip install -r requirements.txt
REM    4. model key configured in .model_config.json
REM         (copy .model_config.example.json and fill api_key)
REM ============================================================

cd /d "%~dp0"

REM Clear stray env vars that could override the port / bind address.
set SERVER__PORT=
set SERVER__HOST=

if not exist ".model_config.json" (
    echo [WARN] .model_config.json not found.
    echo        copy .model_config.example.json to .model_config.json and fill api_key
    echo        the service will still start, but chat replies will fail.
    echo.
)

echo [1/2] Checking python...
python --version
if errorlevel 1 (
    echo [FAIL] python not found in PATH.
    pause
    exit /b 1
)

echo [2/2] Starting agent service on http://127.0.0.1:9010 ...
echo        gateway route: /api/agent/**  -^>  127.0.0.1:9010
echo.
python agent_service.py

pause
