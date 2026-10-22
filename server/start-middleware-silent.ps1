# 静默启动中间件（Redis 6379 + Nacos 8848）：全程不弹出任何终端窗口
# 用法（无窗口）：
#   powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "D:\DICBSECSPBMA\server\start-middleware-silent.ps1"
# MySQL 3307 是 Windows 服务（MySQL8.0.4），开机自启，本脚本不处理。

$ErrorActionPreference = 'Continue'
$java     = 'D:\Java\jdk-22.0.2\bin\java.exe'
$redisDir = 'D:\Redis\Redis-x64-3.2.100'
$nacosDir = 'D:\nacos'

function Test-Port($port) {
  return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

# Redis
if (Test-Port 6379) {
  # 已在监听，跳过
} else {
  Start-Process -FilePath (Join-Path $redisDir 'redis-server.exe') `
                -WorkingDirectory $redisDir -WindowStyle Hidden
}

# Nacos（standalone）
# -Dnacos.home 与 --server.port 缺一不可：
#   不给 nacos.home 会回退到 %USERPROFILE%\nacos（无 conf/）并随机端口（如 34249），服务注册不上。
if (Test-Port 8848) {
  # 已在监听，跳过
} else {
  Start-Process -FilePath $java `
                -ArgumentList '-Dnacos.standalone=true', "-Dnacos.home=$nacosDir",
                              '-jar', 'target\nacos-server.jar', '--server.port=8848' `
                -WorkingDirectory $nacosDir -WindowStyle Hidden
}

# 等待就绪（最多 90s）
$deadline = (Get-Date).AddSeconds(90)
while ((Get-Date) -lt $deadline) {
  if ((Test-Port 6379) -and (Test-Port 8848)) { break }
  Start-Sleep -Seconds 2
}

# 结果写入日志（窗口不可见，只能看日志）
$logDir = Join-Path $PSScriptRoot '..\logs'
$logDir = [System.IO.Path]::GetFullPath($logDir)
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir | Out-Null }
$log = Join-Path $logDir 'middleware-start.log'
"[{0}] Redis6379={1} Nacos8848={2}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'),
  $(if (Test-Port 6379) { 'UP' } else { 'DOWN' }),
  $(if (Test-Port 8848) { 'UP' } else { 'DOWN' }) | Out-File -FilePath $log -Append -Encoding utf8
