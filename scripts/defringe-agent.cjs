#!/usr/bin/env node
/**
 * scripts/defringe-agent.cjs —— 机器人素材「去灰边」（color bleed），输出干净透明底的 agent.png
 *
 * 背景：design-assets/agent1-256.png（256px 中间稿）本身已是透明底（alpha 分布 36k 全透 / 26k 实心 / 3k 半透明），
 *   但**透明与半透明区域的 RGB 是灰色**（实测中位 rgb≈140，透明角 rgb≈170）——
 *   这是抠图/导出时残留的 matte 底色。好处是看图看不出，坏处是小尺寸显示（底栏只显示
 *   100rpx 左右、DPR 采样）时，边缘插值会把这层灰混进轮廓，看起来像机器人外面罩了一圈
 *   灰雾 / 一块底 —— 也就是「背景没扣干净」的观感。
 *
 * 处理：alpha 原样保留（边缘的 3000 个半透明像素是抗锯齿细节，绝不能重阈值化），
 *   只把 alpha < 255 的像素 RGB 换成**最近实心像素的颜色**（由内向外多轮扩散），
 *   透明区同样填色。这样缩放时任何插值采样到的都是机身色，边缘不会发灰。
 *
 * 用法：node scripts/defringe-agent.cjs [--preview]
 *   输入 design-assets/agent1-256.png，输出 mobile/images/agent.png（原图不动）
 *   ⚠️ 输出的是全彩 PNG（约 86K），重跑后需再压缩到微信 200K 资源限制内：
 *     Pillow 缩到 200px + 255 色量化可降到约 9K（保留 alpha），命令见 .workbuddy/memory/2026-12-15.md
 *   --preview 额外输出白底/深底两张放大对照图到 .workbuddy/tmp/
 */
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const ROOT = path.resolve(__dirname, '..')
const SRC = path.join(ROOT, 'design-assets/agent1-256.png')
const OUT = path.join(ROOT, 'mobile/images/agent.png')
const TMP = path.join(ROOT, '.workbuddy/tmp')
const PREVIEW = process.argv.includes('--preview')

/* ---------------- 解码（8bit、非隔行、colorType 2/6） ---------------- */

function decodePng(buf) {
  if (buf.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('不是 PNG')
  let off = 8, w = 0, h = 0, depth = 0, colorType = 0, interlace = 0
  const idat = []
  while (off < buf.length) {
    const len = buf.readUInt32BE(off)
    const type = buf.slice(off + 4, off + 8).toString('ascii')
    const data = buf.slice(off + 8, off + 8 + len)
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4)
      depth = data[8]; colorType = data[9]; interlace = data[12]
    } else if (type === 'IDAT') idat.push(data)
    else if (type === 'IEND') break
    off += 12 + len
  }
  if (depth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`暂不支持 depth=${depth} colorType=${colorType} interlace=${interlace}`)
  }
  const ch = colorType === 6 ? 4 : 3
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const stride = w * ch
  const px = Buffer.alloc(w * h * 4)
  let prev = Buffer.alloc(stride)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const line = Buffer.from(raw.slice(y * (stride + 1) + 1, (y + 1) * (stride + 1)))
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? line[i - ch] : 0
      const b = prev[i]
      const c = i >= ch ? prev[i - ch] : 0
      let v = line[i]
      if (f === 1) v += a
      else if (f === 2) v += b
      else if (f === 3) v += (a + b) >> 1
      else if (f === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      line[i] = v & 0xff
    }
    prev = line
    for (let x = 0; x < w; x++) {
      const s = x * ch, d = (y * w + x) * 4
      px[d] = line[s]; px[d + 1] = line[s + 1]; px[d + 2] = line[s + 2]
      px[d + 3] = ch === 4 ? line[s + 3] : 255
    }
  }
  return { w, h, px }
}

/* ---------------- 编码（8bit RGBA、filter 0） ---------------- */

const CRC_TABLE = (() => {
  const t = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()
const crc32 = (buf) => {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function encodePng(w, h, px) {
  const stride = w * 4
  const raw = Buffer.alloc((stride + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0
    px.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

/* ---------------- 去灰边 ---------------- */

function defringe(w, h, px) {
  const n = w * h
  const done = new Uint8Array(n)          // 颜色是否已确定（= 原图实心像素）
  for (let i = 0; i < n; i++) if (px[i * 4 + 3] === 255) done[i] = 1

  // 由内向外多轮扩散：每轮把「有实心邻居的未知像素」染成这些邻居的均值色
  let round = 0
  let remaining = n - done.reduce((s, v) => s + v, 0)
  while (remaining > 0 && round < 400) {
    round++
    const newly = []
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (done[i]) continue
        let r = 0, g = 0, b = 0, cnt = 0
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
            const j = ny * w + nx
            if (!done[j]) continue
            r += px[j * 4]; g += px[j * 4 + 1]; b += px[j * 4 + 2]; cnt++
          }
        }
        if (cnt) newly.push(i, Math.round(r / cnt), Math.round(g / cnt), Math.round(b / cnt))
      }
    }
    if (!newly.length) break
    for (let k = 0; k < newly.length; k += 4) {
      const i = newly[k]
      px[i * 4] = newly[k + 1]; px[i * 4 + 1] = newly[k + 2]; px[i * 4 + 2] = newly[k + 3]
      done[i] = 1
    }
    remaining -= newly.length / 4
  }
  return { round, remaining }
}

/* ---------------- 预览（合成到白底/深底，放大 2 倍） ---------------- */

function preview(w, h, px, bg) {
  const S = 2, W = w * S, H = h * S
  const out = Buffer.alloc(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const sx = Math.floor(x / S), sy = Math.floor(y / S)
      const s = (sy * w + sx) * 4, d = (y * W + x) * 4
      const a = px[s + 3] / 255
      for (let c = 0; c < 3; c++) out[d + c] = Math.round(px[s + c] * a + bg[c] * (1 - a))
      out[d + 3] = 255
    }
  }
  return encodePng(W, H, out)
}

function main() {
  const { w, h, px } = decodePng(fs.readFileSync(SRC))
  const before = Buffer.from(px)
  const { round, remaining } = defringe(w, h, px)
  fs.writeFileSync(OUT, encodePng(w, h, px))

  console.log('去灰边：' + round + ' 轮扩散，剩余未染色 ' + remaining + ' px')
  console.log('输出 ' + path.relative(ROOT, OUT) + '  ' + (fs.statSync(OUT).size / 1024).toFixed(1) + 'KB')

  if (PREVIEW) {
    fs.mkdirSync(TMP, { recursive: true })
    fs.writeFileSync(path.join(TMP, 'agent-before-white.png'), preview(w, h, before, [255, 255, 255]))
    fs.writeFileSync(path.join(TMP, 'agent-after-white.png'), preview(w, h, px, [255, 255, 255]))
    fs.writeFileSync(path.join(TMP, 'agent-after-blue.png'), preview(w, h, px, [219, 234, 254]))
    console.log('预览写到 .workbuddy/tmp/agent-{before,after}-white.png')
  }
}

main()
