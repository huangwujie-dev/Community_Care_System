@echo off
REM Stop all services of DICBSECSPBMA (by listening port)
for %%p in (8080 9001 9002 9003 9004 9005 9006 9007 8848 6379 5173) do (
  for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":%%p " ^| findstr "LISTENING"') do (
    echo Stopping port %%p (pid %%a)
    taskkill /f /pid %%a >nul 2>&1
  )
)
echo Done.
pause
