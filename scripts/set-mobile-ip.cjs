#!/usr/bin/env node
/**
 * 同步小程序默认后端 IP 到本机当前的局域网 IPv4。
 *
 * 背景：微信小程序没有"获取本机 IP"的 API，真机预览时只能靠
 * `mobile/utils/api.js` 里的 DEFAULT_SERVER_IP 或用户手动输入。
 * 换 Wi-Fi 后 DHCP 会改 IP，默认值就失效了 —— 换网后跑一次本脚本即可。
 *
 * 用法（在仓库根执行）：
 *   node scripts/set-mobile-ip.cjs            自动探测并写入
 *   node scripts/set-mobile-ip.cjs --check    只检查，不写文件
 *   node scripts/set-mobile-ip.cjs 192.168.1.7  手动指定
 */
const fs = require('fs')
const os = require('os')
const path = require('path')
const net = require('net')

const API_FILE = path.join(process.cwd(), 'mobile/utils/api.js')
const IP_RE = /const DEFAULT_SERVER_IP = '([^']+)'/

/** 排除虚拟网卡：VMware/WSL/Docker/VirtualBox 的地址真机连不上 */
const VIRTUAL_IF = /vmware|virtualbox|vethernet|loopback|wsl|docker|hyper-v|tap|tun|zerotier|tailscale/i
/** 排除 169.254.x.x（APIPA，没拿到 DHCP 时的自分配地址） */
const isValid = (ip) => net.isIPv4(ip) && !ip.startsWith('127.') && !ip.startsWith('169.254.')

function detectLanIp() {
  const candidates = []
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' || a.internal || !isValid(a.address)) continue
      candidates.push({ name, ip: a.address, virtual: VIRTUAL_IF.test(name) })
    }
  }
  // 优先真实网卡；同优先级下偏好 192.168.x
  const real = candidates.filter((c) => !c.virtual)
  const pool = real.length ? real : candidates
  pool.sort((a, b) => Number(b.ip.startsWith('192.168.')) - Number(a.ip.startsWith('192.168.')))
  return { best: pool[0] || null, all: candidates }
}

/** 探测网关是否可达（收到任何响应即视为通，包括 401） */
function probeGateway(ip, timeout = 2000) {
  return new Promise((resolve) => {
    const req = require('http').request(
      { host: ip, port: 8080, path: '/api/user/community/list', method: 'GET', timeout },
      (res) => {
        res.resume()
        resolve(res.statusCode)
      }
    )
    req.on('timeout', () => { req.destroy(); resolve(null) })
    req.on('error', () => resolve(null))
    req.end()
  })
}

async function main() {
  const arg = process.argv[2]
  const checkOnly = arg === '--check'

  if (!fs.existsSync(API_FILE)) {
    console.error('找不到文件:', API_FILE, '\n请在仓库根目录执行本脚本')
    process.exit(1)
  }

  const src = fs.readFileSync(API_FILE, 'utf8')
  const m = src.match(IP_RE)
  if (!m) {
    console.error('在 api.js 里没找到 DEFAULT_SERVER_IP，脚本可能需同步更新')
    process.exit(1)
  }
  const current = m[1]

  const { best, all } = detectLanIp()
  const target = arg && !arg.startsWith('--') ? arg : best && best.ip

  console.log('=== 本机网卡 ===')
  all.forEach((c) => console.log(`  ${c.virtual ? '(虚拟)' : '(物理)'} ${c.ip.padEnd(16)} ${c.name}`))

  if (!target || !isValid(target)) {
    console.error('\n没探测到可用的局域网 IPv4，请手动指定：node scripts/set-mobile-ip.cjs <IP>')
    process.exit(1)
  }

  console.log(`\n小程序当前默认 IP: ${current}`)
  console.log(`本机可用局域网 IP: ${target}`)

  if (checkOnly) {
    console.log(current === target ? '\n✅ 一致，无需修改' : `\n⚠️ 不一致，执行 node scripts/set-mobile-ip.cjs 更新`)
  } else if (current === target) {
    console.log('\n✅ 已是最新，未改动文件')
  } else {
    fs.writeFileSync(API_FILE, src.replace(IP_RE, `const DEFAULT_SERVER_IP = '${target}'`), 'utf8')
    console.log(`\n✅ 已写入 ${target}`)
  }

  const code = await probeGateway(target)
  console.log('\n=== 网关连通性 ===')
  if (code === null) {
    console.log(`❌ http://${target}:8080 不可达 —— 后端没启动，或 Windows 防火墙拦了 8080`)
    console.log('   启动后端后重试；防火墙需放行「专用网络」入站 8080')
  } else {
    console.log(`✅ http://${target}:8080 可达（HTTP ${code}，401 属正常，说明网关在工作）`)
    console.log(`   真机预览时接口基地址就是 http://${target}:8080/api`)
  }
}

main()
