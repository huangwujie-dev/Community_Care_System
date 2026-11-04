/*
 * scripts/harness-agent-fab.cjs —— 智能助手悬浮球「可拖拽」的逻辑回归
 *
 * 用 Node mock 掉 wx 运行时，直接跑 mobile/pages/main/index.js，验证：
 *   1) 默认位置：老人在右下角、压在底栏上沿之上；健康页更高（让开通栏按钮）
 *   2) 家属（role≠1）不显示悬浮球
 *   3) 拖动跟手：位移多少，left/top 就变多少
 *   4) 拖到屏幕外被夹住（不会拖丢，也不会遮住状态栏/底栏）
 *   5) 轻点（位移 < 6px）不算拖动：位置不动、不进拖动态
 *   6) 松手后位置写入 storage；重进页面沿用（换机型越界会被夹回屏幕内）
 *   7) 拖完立刻补发的 tap 被挡掉，不会顺手打开助手；正常轻点才跳转
 *   8) 拖过之后切 tab 保持用户摆法，没拖过则按 tab 用默认角
 *
 * 运行： node scripts/harness-agent-fab.cjs
 */

const path = require('path')
const MOBILE = path.resolve(__dirname, '..', 'mobile')

let pass = 0
let fail = 0

function ok(name, cond, extra) {
  if (cond) {
    pass++
    console.log('  ✓ ' + name)
  } else {
    fail++
    console.log('  ✗ ' + name + (extra ? '  → ' + extra : ''))
  }
}

const WIN = { windowWidth: 375, windowHeight: 812, statusBarHeight: 44, safeArea: { top: 44, bottom: 778 } }

/**
 * 装配 mock 运行时并返回一个「页面实例」。
 * @param {object} opt { role, storage, tab }
 */
function loadPage(opt) {
  const o = opt || {}
  const storage = o.storage || {}
  const calls = { navigateTo: [] }

  global.wx = {
    getStorageSync: (k) => (k in storage ? storage[k] : ''),
    setStorageSync: (k, v) => { storage[k] = v },
    getWindowInfo: () => WIN,
    getSystemInfoSync: () => WIN,
    navigateTo: (x) => { calls.navigateTo.push(x.url) }
  }
  global.getCurrentPages = () => [{}]

  // 清缓存：页面与其依赖（nav/safe-area）都要重新加载，才能吃到新的 mock
  for (const k of Object.keys(require.cache)) {
    if (k.indexOf(MOBILE) >= 0) delete require.cache[k]
  }

  let conf = null
  global.Page = (c) => { conf = c }
  require(path.join(MOBILE, 'pages', 'main', 'index.js'))

  const page = Object.create(null)
  Object.assign(page, conf)
  page.data = JSON.parse(JSON.stringify(conf.data))
  page.setData = function (patch, cb) {
    Object.assign(this.data, patch)
    if (typeof cb === 'function') cb()
  }
  page.selectComponent = () => null
  page.__storage = storage   // 断言用：方便看这次运行写过什么
  if (o.role != null) storage.userInfo = { role: o.role }
  return { page, storage, calls }
}

/** 模拟一次完整触摸：按下 →（若干移动）→ 抬起 */
function touch(page, from, moves) {
  page.onFabTouchStart({ touches: [{ clientX: from.x, clientY: from.y }] })
  for (const m of moves || []) {
    page.onFabTouchMove({ touches: [{ clientX: m.x, clientY: m.y }] })
  }
  page.onFabTouchEnd({})
}

const size = Math.round((112 * WIN.windowWidth) / 750)   // 112rpx → 56px
const safeBottom = WIN.windowHeight - WIN.safeArea.bottom // 34
const tabBarH = Math.round((100 * WIN.windowWidth) / 750) + safeBottom

console.log('\n[1] 默认位置（未拖动过）')
{
  const { page } = loadPage({ role: 1 })
  page.onLoad({})
  const d = page.data
  ok('老人端显示悬浮球', d.isElderly === true)
  ok('默认贴右边（留 32rpx=16px）', d.fabLeft === WIN.windowWidth - 16 - size, 'left=' + d.fabLeft)
  ok('底边在底栏上沿之上（留 32rpx）', WIN.windowHeight - d.fabTop - size === 66 + safeBottom,
    'bottom=' + (WIN.windowHeight - d.fabTop - size))
  ok('不压底栏（球底 < 屏幕底 - 底栏高）', d.fabTop + size <= WIN.windowHeight - tabBarH, 'top=' + d.fabTop)
}

console.log('\n[2] 家属/管理员不显示')
{
  const { page } = loadPage({ role: 2 })
  page.onLoad({})
  ok('role=2 → isElderly=false（模板里整颗不渲染）', page.data.isElderly === false)
}

console.log('\n[3] 拖动跟手')
{
  const { page } = loadPage({ role: 1 })
  page.onLoad({})
  const l0 = page.data.fabLeft
  const t0 = page.data.fabTop
  page.onFabTouchStart({ touches: [{ clientX: 300, clientY: 700 }] })
  page.onFabTouchMove({ touches: [{ clientX: 260, clientY: 660 }] })
  const dragDuring = page.data.fabDragging
  page.onFabTouchMove({ touches: [{ clientX: 200, clientY: 620 }] })
  page.onFabTouchEnd({})
  ok('向左上拖 100/-80：left 减 100', page.data.fabLeft === l0 - 100, 'left=' + page.data.fabLeft)
  ok('top 减 80', page.data.fabTop === t0 - 80, 'top=' + page.data.fabTop)
  ok('拖动中进入拖动态（关掉点击缩放）', dragDuring === true)
  ok('松手后退出拖动态', page.data.fabDragging === false)
}

console.log('\n[4] 越界夹取')
{
  const { page } = loadPage({ role: 1 })
  page.onLoad({})
  touch(page, { x: 300, y: 700 }, [{ x: -400, y: -900 }])
  ok('左上越界 → 贴左上安全线', page.data.fabLeft === 8 && page.data.fabTop === WIN.statusBarHeight + 8,
    page.data.fabLeft + ',' + page.data.fabTop)

  const r2 = loadPage({ role: 1 })
  r2.page.onLoad({})
  touch(r2.page, { x: 300, y: 700 }, [{ x: 2000, y: 2000 }])
  const maxLeft = WIN.windowWidth - size - 8
  const maxTop = WIN.windowHeight - tabBarH - 8 - size
  ok('右下越界 → 贴右/底栏上沿', r2.page.data.fabLeft === maxLeft && r2.page.data.fabTop === maxTop,
    r2.page.data.fabLeft + ',' + r2.page.data.fabTop)
}

console.log('\n[5] 轻点不算拖动')
{
  const { page } = loadPage({ role: 1 })
  page.onLoad({})
  const l0 = page.data.fabLeft
  const t0 = page.data.fabTop
  let dragDuring = null
  page.onFabTouchStart({ touches: [{ clientX: 300, clientY: 700 }] })
  page.onFabTouchMove({ touches: [{ clientX: 303, clientY: 702 }] })   // 3px 抖动
  dragDuring = page.data.fabDragging
  page.onFabTouchEnd({})
  ok('3px 抖动不移动球', page.data.fabLeft === l0 && page.data.fabTop === t0)
  ok('3px 抖动不进拖动态', dragDuring === false)
  ok('轻点不写 storage', !('agent_fab_pos_v1' in page.__storage || false))
}

console.log('\n[6] 松手记住位置 + 重进沿用')
{
  const r = loadPage({ role: 1 })
  r.page.onLoad({})
  touch(r.page, { x: 300, y: 700 }, [{ x: 250, y: 640 }])
  const saved = r.storage.agent_fab_pos_v1
  ok('位置写入 storage', saved && typeof saved.left === 'number' && typeof saved.top === 'number',
    JSON.stringify(saved))
  ok('存的就是当前坐标', saved.left === r.page.data.fabLeft && saved.top === r.page.data.fabTop)

  // 重进：同一个 storage，新页面实例
  const again = loadPage({ role: 1, storage: r.storage })
  again.page.onLoad({})
  ok('重进后仍是用户摆的位置', again.page.data.fabLeft === saved.left && again.page.data.fabTop === saved.top,
    again.page.data.fabLeft + ',' + again.page.data.fabTop)

  // 换机型（窗口变小）：旧坐标越界 → 夹回屏幕内
  const small = loadPage({ role: 1, storage: { agent_fab_pos_v1: { left: 900, top: 1800 } } })
  small.page.onLoad({})
  ok('换小屏机型越界坐标被夹回', small.page.data.fabLeft === WIN.windowWidth - size - 8
    && small.page.data.fabTop === WIN.windowHeight - tabBarH - 8 - size,
  small.page.data.fabLeft + ',' + small.page.data.fabTop)
}

console.log('\n[7] 拖动后补发的 tap 被挡掉 / 正常轻点才跳转')
{
  const r = loadPage({ role: 1 })
  r.page.onLoad({})
  touch(r.page, { x: 300, y: 700 }, [{ x: 240, y: 640 }])
  r.page.onAgentFab()
  ok('刚拖完的 tap 不打开助手', r.calls.navigateTo.length === 0, JSON.stringify(r.calls.navigateTo))

  // 越过 320ms 冷却窗口（mock Date.now 前移）
  const realNow = Date.now
  Date.now = () => realNow() + 1000
  r.page.onAgentFab()
  Date.now = realNow
  ok('冷却后点击正常打开 /pages/agent/index',
    r.calls.navigateTo[0] === '/pages/agent/index', JSON.stringify(r.calls.navigateTo))

  const tap = loadPage({ role: 1 })
  tap.page.onLoad({})
  tap.page.onAgentFab()
  ok('没拖过时轻点直接跳转', tap.calls.navigateTo[0] === '/pages/agent/index')
}

console.log('\n[8] 切 tab 的位置策略')
{
  const r = loadPage({ role: 1 })
  r.page.onLoad({})
  const homeTop = r.page.data.fabTop
  r.page.__goTab('health')
  ok('没拖过：健康页把球抬高（让开「添加记录」）', r.page.data.fabTop < homeTop,
    homeTop + ' → ' + r.page.data.fabTop)
  r.page.__goTab('home')
  ok('切回首页回到默认角', r.page.data.fabTop === homeTop)

  // 拖过之后再切 tab：保持用户摆法
  touch(r.page, { x: 300, y: 700 }, [{ x: 260, y: 660 }])
  const userLeft = r.page.data.fabLeft
  const userTop = r.page.data.fabTop
  r.page.__goTab('health')
  ok('拖过之后切到健康页仍是用户摆的位置',
    r.page.data.fabLeft === userLeft && r.page.data.fabTop === userTop,
    r.page.data.fabLeft + ',' + r.page.data.fabTop)
}

console.log('\n[9] 玻璃底样式（守住 Skyline 的几条限制）')
{
  const fs = require('fs')
  const wxss = fs.readFileSync(path.join(MOBILE, 'pages/main/index.wxss'), 'utf8')
  const wxml = fs.readFileSync(path.join(MOBILE, 'pages/main/index.wxml'), 'utf8')

  // 取出 .agent-fab { ... } 声明块（到第一个独立 } 为止）
  const m = wxss.match(/\.agent-fab\s*\{([\s\S]*?)\n\}/)
  const block = m ? m[1] : ''
  ok('能定位 .agent-fab 样式块', !!block)

  const shadowLine = (block.match(/box-shadow:[^;\n]*/) || [''])[0]
  // 去掉颜色函数内部的逗号（rgba(1,2,3,.2) 里的逗号不算「多层阴影」）
  const shadowBare = shadowLine.replace(/rgba?\([^)]*\)|hsla?\([^)]*\)/g, 'COLOR')
  ok('有 box-shadow', /box-shadow:/.test(shadowLine))
  ok('box-shadow 只有一层（Skyline 不支持逗号叠加）', !shadowBare.includes(','), shadowLine)
  ok('阴影带 blur 半径 ≥ 20rpx（玻璃球要飘起来）',
    Number((shadowLine.match(/(\d+)rpx/g) || []).map((s) => parseInt(s, 10))[1] || 0) >= 20,
    shadowLine)

  ok('有 backdrop-filter 磨砂', /backdrop-filter:\s*blur\(/.test(block))
  ok('backdrop-filter 没写复合滤镜（Skyline 只认单个函数）',
    !/backdrop-filter:[^;\n]*(saturate|brightness|contrast)/.test(block))

  ok('显式写了 border-width（Skyline 默认 3px，不写就是粗边）',
    /border-width:\s*1rpx/.test(block))
  ok('玻璃切口边是白色半透明（不是灰边）',
    /border-color:\s*rgba\(255,\s*255,\s*255/.test(block))
  ok('玻璃底是半透明 rgba 渐变',
    /background-image:\s*linear-gradient\([^;]*rgba\(/.test(block))
  ok('没有用 background 简写代替 background-image',
    !/(^|\n)\s*background:\s*linear-gradient/.test(block))
  ok('没有残留的高光斑元素（56px 上会看成白斑）',
    !/agent-fab__gloss/.test(wxss) && !/agent-fab__gloss/.test(wxml))
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败\n')
process.exit(fail ? 1 : 0)
