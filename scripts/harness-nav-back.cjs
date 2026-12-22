/*
 * scripts/harness-nav-back.cjs —— 导航栏返回兜底回归
 *
 * 需求：在带导航栏的页面点返回，若页面栈里没有上一页（分享/扫码/开发工具直接打开二级页等），
 * 不能 wx.navigateBack 直接把小程序退出，要 reLaunch 回首页 /pages/main/index?tab=home。
 *
 * 运行： node scripts/harness-nav-back.cjs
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

const HOME = '/pages/main/index?tab=home'
let calls = { back: [], relaunch: [] }
let stack = []

global.wx = {
  navigateBack: (o) => { calls.back.push(o && o.delta) },
  reLaunch: (o) => { calls.relaunch.push(o && o.url) }
}
global.getCurrentPages = () => stack

const nav = require(path.join(MOBILE, 'utils', 'nav.js'))

function resetCalls() {
  calls = { back: [], relaunch: [] }
}

function loadNavBar() {
  let captured = null
  global.Component = (cfg) => { captured = cfg }
  const p = path.join(MOBILE, 'components', 'navigation-bar', 'navigation-bar.js')
  delete require.cache[require.resolve(p)]
  require(p)
  if (!captured) throw new Error('Component() 未被调用')
  return captured
}

const cfg = loadNavBar()
function makeInst(delta) {
  const events = []
  return {
    data: { delta },
    triggerEvent: (name, detail) => events.push({ name, detail }),
    events
  }
}

console.log('\n[1] 有上一页：正常 navigateBack')
resetCalls()
stack = [{ route: 'pages/main/index' }, { route: 'pages/announcements/index' }]
let inst = makeInst(1)
cfg.methods.back.call(inst)
ok('执行 navigateBack({delta:1})', calls.back.length === 1 && calls.back[0] === 1, JSON.stringify(calls))
ok('不触发 reLaunch', calls.relaunch.length === 0, JSON.stringify(calls))
ok('仍派发 back 事件', inst.events.length === 1 && inst.events[0].name === 'back')

console.log('\n[2] 二级页是栈底（仅 1 页）：回首页，不退出小程序')
resetCalls()
stack = [{ route: 'pages/announcement-detail/index' }]
inst = makeInst(1)
cfg.methods.back.call(inst)
ok('不调用 navigateBack', calls.back.length === 0, JSON.stringify(calls))
ok('reLaunch 到首页容器', calls.relaunch.length === 1 && calls.relaunch[0] === HOME, JSON.stringify(calls))
ok('仍派发 back 事件', inst.events.length === 1 && inst.events[0].name === 'back')

console.log('\n[3] 多级返回 delta=2，栈深 3：正常返回 2 层')
resetCalls()
stack = [{ route: 'pages/main/index' }, { route: 'pages/services/index' }, { route: 'pages/service-detail/index' }]
inst = makeInst(2)
cfg.methods.back.call(inst)
ok('执行 navigateBack({delta:2})', calls.back.length === 1 && calls.back[0] === 2, JSON.stringify(calls))
ok('不触发 reLaunch', calls.relaunch.length === 0, JSON.stringify(calls))

console.log('\n[4] 多级返回 delta=2，栈深 2：不够退，回首页')
resetCalls()
stack = [{ route: 'pages/main/index' }, { route: 'pages/service-detail/index' }]
inst = makeInst(2)
cfg.methods.back.call(inst)
ok('不调用 navigateBack', calls.back.length === 0, JSON.stringify(calls))
ok('reLaunch 到首页容器', calls.relaunch.length === 1 && calls.relaunch[0] === HOME, JSON.stringify(calls))

console.log('\n[5] 页面栈为空（异常兜底）：回首页')
resetCalls()
stack = []
inst = makeInst(1)
cfg.methods.back.call(inst)
ok('不调用 navigateBack', calls.back.length === 0, JSON.stringify(calls))
ok('reLaunch 到首页容器', calls.relaunch.length === 1 && calls.relaunch[0] === HOME, JSON.stringify(calls))

console.log('\n[6] utils/nav.back 直接被页面调用（保存成功后的自动返回）')
resetCalls()
stack = [{ route: 'pages/health-record-add/index' }]
const r1 = nav.back()
ok('栈底时返回 false 且回首页', r1 === false && calls.relaunch[0] === HOME && calls.back.length === 0, JSON.stringify(calls))
resetCalls()
stack = [{ route: 'pages/main/index' }, { route: 'pages/health-record-add/index' }]
const r2 = nav.back()
ok('有上一页时返回 true 且 navigateBack', r2 === true && calls.back[0] === 1 && calls.relaunch.length === 0, JSON.stringify(calls))

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败')
process.exit(fail === 0 ? 0 : 1)
