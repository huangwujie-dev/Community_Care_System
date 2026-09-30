// 一键把小程序默认服务器 IP 同步为电脑当前局域网 IPv4
// 用法：node server/update-ip.cjs   （换 Wi-Fi 后跑一次，然后重新点「预览」）
// 说明：真机上还支持运行时切换——登录页底部「服务器地址」直接输入新 IP，无需重跑本脚本
const os = require('os')
const fs = require('fs')
const path = require('path')

const API_FILE = path.join(__dirname, '..', 'mobile', 'utils', 'api.js')

function pickLanIp() {
  const cands = []
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const it of list || []) {
      if (it.family !== 'IPv4' || it.internal) continue
      // 排除 VMware/虚拟网卡（它们不是手机能访问到的物理网卡）
      if (/vmware|virtual|veth|docker|loopback/i.test(name)) continue
      cands.push({ name, address: it.address })
    }
  }
  if (!cands.length) return null
  // 优先常见私网段（192.168.x / 10.x / 172.16-31.x）
  const priv = cands.find(c => /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))\./.test(c.address))
  return priv || cands[0]
}

const picked = pickLanIp()
if (!picked) {
  console.error('未找到可用的局域网 IPv4（请检查网络连接）')
  process.exit(1)
}

let src = fs.readFileSync(API_FILE, 'utf8')
const re = /const DEFAULT_SERVER_IP = '[^']*'/
if (!re.test(src)) {
  console.error('api.js 中未找到 DEFAULT_SERVER_IP 定义')
  process.exit(1)
}
src = src.replace(re, "const DEFAULT_SERVER_IP = '" + picked.address + "'")
fs.writeFileSync(API_FILE, src)
console.log('已更新 mobile/utils/api.js 的 DEFAULT_SERVER_IP -> ' + picked.address + ' (' + picked.name + ')')
console.log('请在微信开发者工具中重新点击「预览」')
