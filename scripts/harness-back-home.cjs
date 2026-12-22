/*
 * scripts/harness-back-home.cjs —— 「非首页 tab 返回先回首页，再返回才退出小程序」回归
 *
 * 需求：在 订单 / 健康 / 我的 三个 tab（容器页 swiper 的 1/2/3 号 pane）触发系统返回时，
 * 不要直接退出小程序，而是先切回 首页 tab；回到首页后再返回才退出小程序。
 *
 * 实现：容器页挂一个不可见的 page-container 作为返回守卫（backGuard）：
 *   · 非首页 tab 时 show=true → 系统返回被它接管（只关闭容器，不退出小程序）
 *   · beforeleave 里调用 onBackGuardLeave() → 切回首页并收起守卫
 *   · 首页 tab 时 show=false → 返回走系统默认行为（退出小程序）
 *
 * 运行： node scripts/harness-back-home.cjs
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

/** 装配 mock 运行时并加载 pages/main/index.js */
function loadContainerPage() {
  global.wx = {
    getStorageSync: (k) => (k === 'userInfo' ? { role: 1, id: 1 } : ''),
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
  console.log('\n[1] 首页：不立守卫（返回交还系统 → 退出小程序）')
  {
    const page = loadContainerPage()
    page.onLoad({ tab: 'home' })
    ok('index = 0', page.data.index === 0)
    ok('backGuard = false', page.data.backGuard === false, String(page.data.backGuard))
    page.onBackGuardLeave()
    ok('首页触发 beforeleave 不改动页面', page.data.index === 0 && page.data.currentKey === 'home')
  }

  console.log('\n[2] 订单 / 健康 / 我的：返回先回首页')
  for (const [key, idx] of [['orders', 1], ['health', 2], ['profile', 3]]) {
    const page = loadContainerPage()
    page.onLoad({ tab: 'home' })
    page.__goTab(key)
    await sleep(5)
    ok(key + '：index = ' + idx, page.data.index === idx, String(page.data.index))
    ok(key + '：backGuard = true', page.data.backGuard === true, String(page.data.backGuard))

    page._paneCalls.length = 0
    // 模拟系统返回：框架关闭守卫 → beforeleave
    page.onBackGuardLeave()
    await sleep(5)
    ok(key + '：返回后落回首页', page.data.index === 0 && page.data.currentKey === 'home',
      page.data.index + '/' + page.data.currentKey)
    ok(key + '：返回后守卫收起（下次返回才退出小程序）', page.data.backGuard === false, String(page.data.backGuard))
    ok(key + '：首页 pane 显示、原 pane 隐藏',
      page._paneCalls.indexOf('show:#pane-home') >= 0 &&
      page._paneCalls.indexOf('hide:#pane-' + key) >= 0,
      JSON.stringify(page._paneCalls))

    // 再返回一次：首页上守卫已收起，这里不会再有切换动作
    page._paneCalls.length = 0
    page.onBackGuardLeave()
    ok(key + '：首页再触发 beforeleave 不再切页', page.data.index === 0 && page._paneCalls.length === 0,
      JSON.stringify(page._paneCalls))
    page.onUnload()
  }

  console.log('\n[3] 守卫状态跟随切页同步（点底栏 / 手势滑动 / 深链）')
  {
    const page = loadContainerPage()
    page.onLoad({ tab: 'profile' })
    ok('深链 ?tab=profile 直接立守卫', page.data.index === 3 && page.data.backGuard === true,
      page.data.index + '/' + page.data.backGuard)

    // 程序自己切回首页：setData 已把 backGuard 置 false，随后到达的 beforeleave 必须被忽略
    page.__goTab('home')
    await sleep(5)
    ok('点底栏回首页后守卫收起', page.data.index === 0 && page.data.backGuard === false,
      page.data.index + '/' + page.data.backGuard)
    page._paneCalls.length = 0
    page.onBackGuardLeave()
    ok('程序收起触发 beforeleave 不重复切页', page._paneCalls.length === 0, JSON.stringify(page._paneCalls))

    // 手指滑动：首页 → 健康 立守卫；健康 → 首页 收守卫
    page.onSwiperChange({ detail: { current: 2 } })
    ok('滑到健康：立守卫', page.data.index === 2 && page.data.backGuard === true,
      page.data.index + '/' + page.data.backGuard)
    page.onSwiperChange({ detail: { current: 0 } })
    ok('滑回首页：收守卫', page.data.index === 0 && page.data.backGuard === false,
      page.data.index + '/' + page.data.backGuard)
    page._paneCalls.length = 0
    page.onBackGuardLeave()
    ok('滑回首页后 beforeleave 不切页', page._paneCalls.length === 0)

    // 首页 → 我的（跨多页瞬时切）：守卫同样立起来
    page.__goTab('profile')
    await sleep(5)
    ok('跨多页切到我的：立守卫', page.data.index === 3 && page.data.backGuard === true)
    page.onBackGuardLeave()
    await sleep(5)
    ok('我的返回 → 首页', page.data.index === 0 && page.data.backGuard === false)
    page.onUnload()
  }

  console.log('\n[4] 静态校验：容器页挂了不可见 page-container 守卫')
  {
    const mainWxml = fs.readFileSync(path.join(MOBILE, 'pages', 'main', 'index.wxml'), 'utf8')
    const mainJs = fs.readFileSync(path.join(MOBILE, 'pages', 'main', 'index.js'), 'utf8')
    const block = (mainWxml.match(/<page-container[\s\S]*?\/>/) || [''])[0]
    ok('存在 page-container 节点', !!block)
    ok('show 绑定 backGuard', block.indexOf('show="{{backGuard}}"') >= 0)
    ok('无遮罩 overlay=false', block.indexOf('overlay="{{false}}"') >= 0)
    ok('动画时长 0', block.indexOf('duration="{{0}}"') >= 0)
    ok('不接收触摸（pointer-events:none）', block.indexOf('pointer-events:none') >= 0)
    ok('零尺寸不参与布局', block.indexOf('width:0') >= 0 && block.indexOf('height:0') >= 0)
    ok('监听 beforeleave', block.indexOf('bind:beforeleave="onBackGuardLeave"') >= 0)
    ok('JS 有 onBackGuardLeave 处理', mainJs.indexOf('onBackGuardLeave()') >= 0 &&
      mainJs.indexOf('this.switchTo(0)') >= 0)
    ok('页面内只有一个 page-container', (mainWxml.match(/<page-container/g) || []).length === 1)
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败')
  process.exit(fail === 0 ? 0 : 1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
