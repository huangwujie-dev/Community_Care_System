@echo off
REM Stop ONLY the middleware (Redis 6379 / Nacos 8848), keep IDEA-launched services running.
for %%p in (8848 6379) do (
  for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":%%p " ^| findstr "LISTENING"') do (
    echo Stopping port %%p (pid %%a)
    taskkill /f /pid %%a >nul 2>&1
  )
)
echo Done.
pause
