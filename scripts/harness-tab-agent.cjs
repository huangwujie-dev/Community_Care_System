/*
 * scripts/harness-tab-agent.cjs —— 底栏「中央凸起机器人圆章 → 智能助手」的回归
 *
 * 背景（2026-12-14 改造）：
 *   · 底栏原来是 首页/订单/呼叫/健康/我的，呼叫是 swiper 的一页；
 *   · 现在中间那颗换成「助手」：凸出栏沿的机器人圆章（pane: false, raised: true），
 *     点它打开智能助手二级页 /pages/agent/index，不占 swiper 页；
 *   · 原来右下角可拖拽的智能助手悬浮球整套删掉（入口挪进了底栏）；
 *   · 家属端中间那颗仍沿用「呼叫」：同一位置同一形态，点一下直接拨社区电话；
 *   · 紧急求助页退回独立页，由首页左上角「呼叫」图标 / 操作指南走 tabs.go('sos') 打开。
 *
 * 验证点：
 *   1) 底栏配置：5 个入口、中间是 agent、raised、pane=false；PANES 只有 4 页
 *   2) 按角色取入口：老人端中间 agent，家属端换成 sos（raised 保留）
 *   3) 点助手：老人 → nav.open('/pages/agent/index')，不 reLaunch、不切 swiper 页
 *   4) 点 SOS：老人 → 打开紧急求助页；家属 → 直接拨社区电话（不跳页）
 *   5) pane 切页与滑动链只剩 首页→订单→健康→我的（助手不在链上）
 *   6) 容器页：深链落位、连点幂等、滑动到达、mounted 长度 4、旧 ?tab=sos 回落首页
 *   7) 静态校验：悬浮球代码/样式已清零、底栏有机器人圆章与「露半个头」的定位、emergency pane 已删
 *
 * 运行： node scripts/harness-tab-agent.cjs
 */

const fs = require('fs')
const path = require('path')

const MOBILE = path.resolve(__dirname, '..', 'mobile')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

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

/** 装配 mock 的 wx 运行时并加载 tabs.js；role 决定底栏中间那颗是助手还是呼叫 */
function loadTabs(opt) {
  const o = opt || {}
  const calls = { navigateTo: [], reLaunch: [], toast: [], phone: [], request: [] }
  const userInfo = { role: o.role === undefined ? 1 : o.role, id: 1, token: 't' }
  global.wx = {
    navigateTo(x) { calls.navigateTo.push(x.url); if (x.success) x.success({}) },
    reLaunch(x) { calls.reLaunch.push(x.url); if (x.success) x.success({}) },
    redirectTo() {},
    navigateBack() {},
    getStorageSync: (k) => (k === 'userInfo' ? userInfo : ''),
    setStorageSync() {},
    clearStorageSync() {},
    showLoading() {},
    hideLoading() {},
    showToast(x) { calls.toast.push(x.title) },
    makePhoneCall(x) { calls.phone.push(x.phoneNumber) },
    request(x) {
      calls.request.push(x.url)
      if (x.success) x.success({ statusCode: 200, data: { code: 200, data: { contactPhone: '0755-12345678' } } })
    }
  }
  global.getCurrentPages = () => (o.container ? [o.container] : [{}])

  for (const k of Object.keys(require.cache)) {
    if (k.indexOf('utils' + path.sep + 'nav.js') >= 0 ||
      k.indexOf('utils' + path.sep + 'tabs.js') >= 0 ||
      k.indexOf('utils' + path.sep + 'api.js') >= 0) {
      delete require.cache[k]
    }
  }
  const tabs = require(path.join(MOBILE, 'utils', 'tabs.js'))
  return { tabs, calls }
}

/** 装配 mock 运行时并加载 pages/main/index.js，返回可直接驱动的 page 对象 */
function loadContainerPage(role) {
  global.wx = {
    getStorageSync: (k) => (k === 'userInfo' ? { role: role === undefined ? 1 : role, id: 1 } : ''),
    setStorageSync() {},
    navigateTo() {},
    reLaunch() {},
    showToast() {},
    getWindowInfo: () => ({ windowWidth: 375, windowHeight: 667, statusBarHeight: 47, safeArea: { top: 47, bottom: 667 } }),
    getSystemInfoSync: () => ({ windowWidth: 375, windowHeight: 667, statusBarHeight: 47, safeArea: { top: 47, bottom: 667 } })
  }
  global.getCurrentPages = () => []

  let cfg = null
  global.Page = (c) => { cfg = c }

  for (const k of Object.keys(require.cache)) {
    if (k.indexOf('pages' + path.sep + 'main') >= 0 ||
      k.indexOf('utils' + path.sep + 'nav.js') >= 0 ||
      k.indexOf('utils' + path.sep + 'tabs.js') >= 0 ||
      k.indexOf('utils' + path.sep + 'api.js') >= 0 ||
      k.indexOf('utils' + path.sep + 'safe-area.js') >= 0) {
      delete require.cache[k]
    }
  }

  require(path.join(MOBILE, 'pages', 'main', 'index.js'))

  const page = Object.assign({}, cfg)
  page.data = JSON.parse(JSON.stringify(cfg.data))
  page.setData = function (obj, cb) {
    Object.assign(this.data, obj)
    if (typeof cb === 'function') cb()
  }
  page._paneCalls = []
  page.selectComponent = function (sel) {
    const calls = this._paneCalls
    return {
      __paneShow() { calls.push('show:' + sel) },
      __paneHide() { calls.push('hide:' + sel) }
    }
  }
  return page
}

async function main() {
  console.log('\n[1] 底栏配置：中间是「助手」圆章')
  {
    const { tabs } = loadTabs({ role: 1 })
    const keys = tabs.TABS.map((t) => t.key)
    ok('顺序 = 首页/订单/助手/健康/我的', keys.join(',') === 'home,orders,agent,health,profile', keys.join(','))
    ok('助手位于正中（下标 2）', tabs.indexOfKey('agent') === 2, String(tabs.indexOfKey('agent')))
    ok('助手标记 pane=false（不占 swiper 页）', tabs.itemOfKey('agent').pane === false)
    ok('助手标记 raised=true（凸出栏沿的圆章）', tabs.itemOfKey('agent').raised === true)
    ok('助手指向智能助手页', tabs.itemOfKey('agent').path === '/pages/agent/index', tabs.itemOfKey('agent').path)
    ok('PANES 只有 4 页', tabs.PANES.map((p) => p.key).join(',') === 'home,orders,health,profile',
      tabs.PANES.map((p) => p.key).join(','))
    ok("paneIndexOfKey('agent') = -1", tabs.paneIndexOfKey('agent') === -1)
  }

  console.log('\n[2] 按角色取入口（中间那颗）')
  {
    const elder = loadTabs({ role: 1 }).tabs
    ok('老人端中间 = 助手', elder.tabList()[2].key === 'agent', elder.tabList()[2].key)
    const fam = loadTabs({ role: 2 }).tabs
    ok('家属端中间 = 呼叫', fam.tabList()[2].key === 'sos', fam.tabList()[2].key)
    ok('家属端同为凸起圆章', fam.tabList()[2].raised === true)
    ok('家属端仍是 5 个入口', fam.tabList().length === 5, String(fam.tabList().length))
    ok('家属端 pane 仍是 4 页（与老人端一致）', fam.PANES.length === 4, String(fam.PANES.length))
  }

  console.log('\n[3] 点「助手」：老人进智能助手页，不切 swiper、不重建容器')
  {
    const { tabs, calls } = loadTabs({ role: 1 })
    const r = tabs.go('agent')
    ok('发起了打开', r === true)
    ok("nav.open('/pages/agent/index')", calls.navigateTo[0] === '/pages/agent/index', String(calls.navigateTo[0]))
    ok('没有 reLaunch 容器', calls.reLaunch.length === 0, JSON.stringify(calls.reLaunch))
  }
  {
    // 家属端中间那颗不是助手；万一被调用也要拦住（不跳页、给提示）
    const { tabs, calls } = loadTabs({ role: 2 })
    tabs.go('agent')
    ok('家属端点助手 → 不跳页', calls.navigateTo.length === 0, JSON.stringify(calls.navigateTo))
    ok('家属端点助手 → 提示只对老人开放', calls.toast.length === 1, JSON.stringify(calls.toast))
  }

  console.log('\n[4] 紧急求助：老人进页面，家属直接拨号')
  {
    const { tabs, calls } = loadTabs({ role: 1 })
    tabs.go('sos')
    ok('老人 → 打开 /pages/emergency/index', calls.navigateTo[0] === '/pages/emergency/index', String(calls.navigateTo[0]))
    ok('老人 → 不 reLaunch', calls.reLaunch.length === 0)
  }
  {
    const { tabs, calls } = loadTabs({ role: 2 })
    tabs.go('sos')
    ok('家属 → 查社区联系电话', calls.request.length === 1 && calls.request[0].indexOf('/provider/communityContact') >= 0,
      JSON.stringify(calls.request))
    await sleep(5)
    ok('家属 → 直接拨号（去掉了非数字字符）', calls.phone[0] === '075512345678', String(calls.phone[0]))
    ok('家属 → 不跳紧急求助页', calls.navigateTo.length === 0, JSON.stringify(calls.navigateTo))
  }

  console.log('\n[5] pane 切页与滑动链（助手不在链上）')
  {
    const { tabs, calls } = loadTabs({ role: 1 })
    tabs.go('orders')
    ok('订单 → reLaunch 容器 ?tab=orders', calls.reLaunch[0] === '/pages/main/index?tab=orders', calls.reLaunch[0])
  }
  {
    const container = { last: null, __goTab(key) { this.last = key } }
    const { tabs } = loadTabs({ role: 1, container })
    tabs.go('health')
    ok('容器内点健康 → 原地切页', container.last === 'health', String(container.last))
    ok('下标映射：首页0/订单1/健康2/我的3',
      tabs.paneIndexOfKey('home') === 0 && tabs.paneIndexOfKey('orders') === 1 &&
      tabs.paneIndexOfKey('health') === 2 && tabs.paneIndexOfKey('profile') === 3)

    const swipe = (key, dx) => {
      const ctx = { _tabSwipe: { x: 200, y: 300, axis: 2, key }, setData() {} }
      tabs.onTabTouchEnd.call(ctx, { changedTouches: [{ clientX: 200 + dx, clientY: 300 }] })
    }
    swipe('orders', -80)
    ok('订单左滑 → 健康（跳过中间的助手）', container.last === 'health', String(container.last))
    container.last = null
    swipe('health', 80)
    ok('健康右滑 → 订单', container.last === 'orders', String(container.last))
    container.last = null
    swipe('profile', -80)
    ok('最后一页左滑不动（不回绕）', container.last === null, String(container.last))
  }

  console.log('\n[6] 容器页：4 页落位与切页')
  {
    const page = loadContainerPage()
    page.onLoad({ tab: 'profile' })
    ok('深链 ?tab=profile → index 3', page.data.index === 3, String(page.data.index))
    ok('底栏高亮 currentKey = profile', page.data.currentKey === 'profile', page.data.currentKey)
    ok('mounted 长度 4',
      JSON.stringify(page.data.mounted) === JSON.stringify([false, false, true, true]),
      JSON.stringify(page.data.mounted))

    const p2 = loadContainerPage()
    p2.onLoad({ tab: 'sos' })
    ok('旧深链 ?tab=sos 回落首页（SOS 已不占底栏）', p2.data.index === 0, String(p2.data.index))

    const p3 = loadContainerPage()
    p3.onLoad({ tab: 'home' })
    p3._paneCalls.length = 0
    p3.__goTab('health')
    await sleep(10)
    ok('首页 → 健康：index 2', p3.data.index === 2, String(p3.data.index))
    ok('隐藏了首页 pane', p3._paneCalls.indexOf('hide:#pane-home') >= 0, JSON.stringify(p3._paneCalls))
    ok('显示了健康 pane', p3._paneCalls.indexOf('show:#pane-health') >= 0, JSON.stringify(p3._paneCalls))

    // 连点同一个 tab 幂等
    const before = p3.data.index
    p3.__goTab('health')
    p3.__goTab('health')
    ok('连点同一 tab 不抖动', p3.data.index === before && p3.data.currentKey === 'health')

    // 手指滑动到达（onSwiperChange）
    p3.onSwiperChange({ detail: { current: 3 } })
    ok('滑到我的：index 3', p3.data.index === 3 && p3.data.currentKey === 'profile')
    p3.onUnload()
  }

  console.log('\n[7] 静态校验：悬浮球清零、圆章样式到位、emergency pane 已删')
  {
    const mainWxml = fs.readFileSync(path.join(MOBILE, 'pages', 'main', 'index.wxml'), 'utf8')
    const mainJs = fs.readFileSync(path.join(MOBILE, 'pages', 'main', 'index.js'), 'utf8')
    const mainWxss = fs.readFileSync(path.join(MOBILE, 'pages', 'main', 'index.wxss'), 'utf8')
    const barWxml = fs.readFileSync(path.join(MOBILE, 'components', 'tab-bar', 'tab-bar.wxml'), 'utf8')
    const barWxss = fs.readFileSync(path.join(MOBILE, 'components', 'tab-bar', 'tab-bar.wxss'), 'utf8')
    const barJs = fs.readFileSync(path.join(MOBILE, 'components', 'tab-bar', 'tab-bar.js'), 'utf8')

    ok('容器页删掉了悬浮球节点', mainWxml.indexOf('agent-fab') < 0)
    ok('容器页 swiper 只有 4 个 swiper-item', (mainWxml.match(/<swiper-item/g) || []).length === 4)
    ok('容器页不再有 emergency pane', mainWxml.indexOf('tab-pane-emergency') < 0)
    ok('容器页 JS 不再有悬浮球逻辑', mainJs.indexOf('setupAgentFab') < 0 && mainJs.indexOf('fabLeft') < 0)
    ok('容器页 wxss 不再有悬浮球样式', mainWxss.indexOf('.agent-fab') < 0)
    ok('容器页 wxss 没有残留 +177 行历史注释（无 fab）', mainWxss.indexOf('磨砂玻璃球') < 0)

    ok('底栏按角色取入口（tabList）', barJs.indexOf('tabList') >= 0)
    ok('底栏渲染机器人图片', barWxml.indexOf('/images/agent.png') >= 0)
    ok('底栏有凸起类名', barWxml.indexOf('tabbar-item--raised') >= 0 && barWxss.indexOf('.tabbar-item--raised') >= 0)
    ok('凸起位 104rpx', /\.tabbar-item--raised \.tabbar-icon-wrap\s*\{[\s\S]*?width:\s*104rpx/.test(barWxss))
    ok('上移 52rpx（露半个头 = 半径）', /\.tabbar-item--raised \.tabbar-icon-wrap\s*\{[\s\S]*?top:\s*-52rpx/.test(barWxss))
    ok('底栏不裁剪探出的半个身位', /\.tabbar\s*\{[\s\S]*?overflow:\s*visible/.test(barWxss))
    ok('家属端圆章是红色电话', /\.tabbar-item--raised\.tabbar-item--sos \.tabbar-icon-wrap\s*\{[\s\S]*?linear-gradient/.test(barWxss))

    // 老人端这颗只放主体：不允许再有任何"牌身"（底色/描边/投影）—— 否则又变回贴纸
    const raisedBlock = (barWxss.match(/\.tabbar-item--raised \.tabbar-icon-wrap\s*\{[\s\S]*?\}/) || [''])[0]
    ok('助手这颗没有底色（无 background）', raisedBlock.length > 0 && raisedBlock.indexOf('background') < 0, raisedBlock.slice(0, 80))
    ok('助手这颗没有描边（无 border）', raisedBlock.indexOf('border') < 0)
    ok('助手这颗没有投影（无 box-shadow）', raisedBlock.indexOf('box-shadow') < 0)
    ok('机器人主体 116rpx（去掉衬底后不放小）', /\.tabbar-bot\s*\{[\s\S]*?width:\s*116rpx/.test(barWxss))
    ok('机器人用去灰边的透明底图（agent.png）', fs.existsSync(path.join(MOBILE, 'images', 'agent.png')))

    // 助手页导航：标题「AI助手」在上，清屏用的「···」在它下面（原先是绝对定位贴在标题左侧）
    const agentWxml = fs.readFileSync(path.join(MOBILE, 'pages', 'agent', 'index.wxml'), 'utf8')
    const agentWxss = fs.readFileSync(path.join(MOBILE, 'pages', 'agent', 'index.wxss'), 'utf8')
    const navMoreBlock = (agentWxss.match(/\.nav-more\s*\{[\s\S]*?\}/) || [''])[0]
    ok('助手页导航标题是「AI助手」', agentWxml.indexOf('>AI助手<') >= 0)
    ok('助手页不再用旧称「智能助手」当标题', agentWxml.indexOf('智能助手') < 0)
    ok('「···」排到标题之后（DOM 顺序在下方）',
      agentWxml.indexOf('nav-center__title') < agentWxml.indexOf('nav-more') &&
      agentWxml.indexOf('nav-center__title') >= 0)
    ok('「···」不再是绝对定位（随标题竖排）',
      navMoreBlock.length > 0 && navMoreBlock.indexOf('position') < 0 && navMoreBlock.indexOf('transform') < 0,
      navMoreBlock.split('\n')[1] || '')
    ok('标题列是竖排居中（flex-column）',
      /\.nav-center\s*\{[\s\S]*?flex-direction:\s*column/.test(agentWxss))

    ok('emergency pane 生成物已删除',
      !fs.existsSync(path.join(MOBILE, 'components', 'tab-pages', 'emergency')))
    ok('容器页 json 不再注册 emergency pane',
      fs.readFileSync(path.join(MOBILE, 'pages', 'main', 'index.json'), 'utf8').indexOf('tab-pane-emergency') < 0)
    ok('生成脚本不再产出 emergency pane',
      fs.readFileSync(path.join(__dirname, 'gen-tab-panes.cjs'), 'utf8').indexOf("pane: 'emergency'") < 0)
  }

  console.log('\n结果：通过 ' + pass + ' 项，失败 ' + fail + ' 项\n')
  process.exit(fail === 0 ? 0 : 1)
}

main()
