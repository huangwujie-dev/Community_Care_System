@echo off
REM ============================================================
REM  Stop the Docker environment (containers only, data kept)
REM  Use "docker compose down -v" to also delete data volumes.
REM ============================================================
cd /d %~dp0

echo Stopping containers ...
docker compose down

echo.
echo Done. Data volumes (mysql-data / redis-data / nacos-data) are kept.
echo To remove them as well:  docker compose down -v
pause
