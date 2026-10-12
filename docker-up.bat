@echo off
REM ============================================================
REM  Start the whole project with Docker
REM  Project name: Graduation_Project (compose name: graduation_project)
REM ============================================================
cd /d %~dp0

echo [1/2] Building images and starting containers ...
docker compose up -d --build
if errorlevel 1 (
  echo.
  echo Build/start FAILED. Check the output above.
  pause
  exit /b 1
)

echo.
echo [2/2] Current status:
docker compose ps

echo.
echo ------------------------------------------------------------
echo   Gateway       : http://localhost:8080
echo   PC Admin      : http://localhost:5173
echo   Nacos Console : http://localhost:8848/nacos
echo   MySQL         : localhost:13307  (user root / pass 123456)
echo   Redis         : localhost:6379
echo ------------------------------------------------------------
echo   Services need ~1 minute to register with Nacos.
echo   View logs:  docker compose logs -f gateway
echo ------------------------------------------------------------
pause
