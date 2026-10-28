/*
 * scripts/harness-sos-toggle.cjs —— 容器页「呼叫 ↔ 订单」快速来回切换的回归
 *
 * 用 Node mock 掉 wx 与 Page 运行时，直接跑 mobile/pages/main/index.js 的覆盖层状态机，验证：
 *   1) 点呼叫 → 覆盖层滑入（sosOpen=true、组件只挂载一次）
 *   2) 「点呼叫后极短时间(5ms)内点订单」→ 覆盖层最终必须收起（这是曾经卡住的 bug：
 *      旧代码 closeSos 有 `if (!sosOpen) return` 早退，首次展开那一帧 sosOpen 还是 false，
 *      收起被整个跳过，随后 30ms 的延迟逻辑又把覆盖层拉回来 → 快速来回点就切不走）
 *   3) 连点 5 个来回 → 最终状态收敛为「覆盖层关闭 + currentKey 回到订单」
 *   4) swiper 只在覆盖层「稳定展开」后才隐藏：快速来回切换期间 swiperHidden 恒为 false
 *   5) 稳定展开 → swiperHidden=true；切回普通 tab → 立刻恢复为 false
 *   6) 覆盖层组件不被销毁（sosMounted 一旦置 true 就不再回落）
 *
 * 运行： node scripts/harness-sos-toggle.cjs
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** 装配 mock 运行时并加载 pages/main/index.js，返回可直接驱动的 page 对象 */
function loadContainerPage() {
  const wx = {
    getStorageSync: () => ({}),
    setStorageSync: () => {},
    navigateTo: () => {},
    reLaunch: () => {},
    navigateBack: () => {},
    getSystemInfoSync: () => ({}),
    getWindowInfo: () => ({})
  }
  global.wx = wx
  global.getCurrentPages = () => []

  let cfg = null
  global.Page = (c) => {
    cfg = c
  }

  const keys = Object.keys(require.cache).filter(
    (k) => k.indexOf('pages' + path.sep + 'main') >= 0 ||
      k.indexOf('utils' + path.sep + 'nav.js') >= 0 ||
      k.indexOf('utils' + path.sep + 'tabs.js') >= 0 ||
      k.indexOf('utils' + path.sep + 'api.js') >= 0
  )
  keys.forEach((k) => delete require.cache[k])

  require(path.join(MOBILE, 'pages', 'main', 'index.js'))

  const page = Object.assign({}, cfg)
  page.data = JSON.parse(JSON.stringify(cfg.data))
  page.setData = function (obj, cb) {
    Object.assign(this.data, obj)
    if (typeof cb === 'function') cb()
  }
  page.selectComponent = () => null
  return page
}

async function main() {
  console.log('\n[1] 点呼叫 → 覆盖层滑入')
  {
    const page = loadContainerPage()
    page.__goTab('sos')
    ok('首帧即挂载并可见', page.data.sosMounted === true && page.data.sosVisible === true)
    ok('首帧还在屏幕外（等下一帧才滑入）', page.data.sosOpen === false)
    ok('底栏高亮切到 sos', page.data.currentKey === 'sos', page.data.currentKey)
    await sleep(80)
    ok('下一帧后滑入到位', page.data.sosOpen === true)
    await sleep(340)
    ok('稳定展开后 swiper 才隐藏', page.data.swiperHidden === true)
    page.onUnload()
  }

  console.log('\n[2] 点呼叫后 5ms 内点订单（曾经的卡死场景）')
  {
    const page = loadContainerPage()
    page.__goTab('sos')            // 覆盖层开始展开（sosOpen 要等 30ms）
    await sleep(5)
    page.__goTab('orders')         // 立刻改主意点订单
    await sleep(400)               // 等所有定时器跑完
    ok('覆盖层最终是收起的', page.data.sosOpen === false, String(page.data.sosOpen))
    ok('覆盖层最终被隐藏（不吃点击）', page.data.sosVisible === false, String(page.data.sosVisible))
    ok('底栏高亮回到订单', page.data.currentKey === 'orders', page.data.currentKey)
    ok('swiper 保持显示', page.data.swiperHidden === false)
    page.onUnload()
  }

  console.log('\n[3] 快速来回切换 5 次（呼叫↔订单）')
  {
    const page = loadContainerPage()
    const hiddenDuringSwitch = []
    for (let i = 0; i < 5; i++) {
      page.__goTab('sos')
      hiddenDuringSwitch.push(page.data.swiperHidden)
      await sleep(8)
      page.__goTab('orders')
      hiddenDuringSwitch.push(page.data.swiperHidden)
      await sleep(8)
    }
    await sleep(400)
    ok('来回切换期间 swiper 从未被隐藏（不触发 display 切换）',
      hiddenDuringSwitch.every((v) => v === false), JSON.stringify(hiddenDuringSwitch))
    ok('最终覆盖层收起', page.data.sosOpen === false && page.data.sosVisible === false,
      `open=${page.data.sosOpen} visible=${page.data.sosVisible}`)
    ok('最终停留在订单页', page.data.currentKey === 'orders', page.data.currentKey)
    ok('覆盖层组件只挂载一次、未被销毁', page.data.sosMounted === true)
    page.onUnload()
  }

  console.log('\n[4] 稳定展开后再切回普通 tab')
  {
    const page = loadContainerPage()
    page.__goTab('sos')
    await sleep(400)
    ok('展开后 swiper 隐藏', page.data.swiperHidden === true)
    page.__goTab('orders')
    ok('切回订单时 swiper 立刻恢复显示', page.data.swiperHidden === false)
    ok('覆盖层开始滑出', page.data.sosOpen === false)
    await sleep(340)
    ok('动画结束后覆盖层隐藏', page.data.sosVisible === false)
    ok('底栏高亮回到订单', page.data.currentKey === 'orders', page.data.currentKey)
    page.onUnload()
  }

  console.log('\n[5] 连点同一个 tab 不会出错')
  {
    const page = loadContainerPage()
    page.__goTab('sos')
    page.__goTab('sos')
    page.__goTab('sos')
    await sleep(400)
    ok('重复点呼叫 → 仍是展开态', page.data.sosOpen === true)
    ok('currentKey 保持 sos', page.data.currentKey === 'sos', page.data.currentKey)
    page.onUnload()
  }

  console.log(`\n结果：通过 ${pass} 项，失败 ${fail} 项`)
  process.exit(fail === 0 ? 0 : 1)
}

main()
