/**
 * 临时验证：智能助手输入区「打字 ⇄ 按住说话」的交互逻辑。
 * 用 mock wx 跑页面 JS，不依赖开发者工具。
 */
const path = require('path')

const MOBILE = path.join(__dirname, '..', 'mobile')
let pass = 0
let fail = 0

function ok(name, cond, extra) {
  if (cond) { pass += 1; console.log('  ✓ ' + name) }
  else { fail += 1; console.log('  ✗ ' + name + (extra === undefined ? '' : ' → ' + extra)) }
}

const tick = () => new Promise(r => setTimeout(r, 5))

function buildRuntime() {
  const calls = { toast: [], modal: [], loading: [], hideKeyboard: 0 }
  const kb = { handlers: [] }
  const rm = {
    handlers: {},
    started: null,
    stops: 0,
    onStart(fn) { this.handlers.start = fn },
    onStop(fn) { this.handlers.stop = fn },
    onError(fn) { this.handlers.error = fn },
    start(opt) { this.started = opt },
    stop() { this.stops += 1 }
  }
  global.wx = {
    getWindowInfo: () => ({ windowHeight: 797, windowWidth: 390, statusBarHeight: 47, safeArea: { bottom: 763 } }),
    getSystemInfoSync: () => ({ windowHeight: 797, windowWidth: 390, statusBarHeight: 47, safeArea: { bottom: 763 } }),
    getStorageSync: () => ({}),
    setStorageSync() {},
    removeStorageSync() {},
    createSelectorQuery: () => ({ select: () => ({ boundingClientRect: () => ({}) }), exec: () => {} }),
    hideKeyboard: () => { calls.hideKeyboard += 1 },
    showToast: (o) => calls.toast.push(o.title),
    showModal: (o) => {
      calls.modal.push(o.content)
      if (o.success) o.success({ confirm: false })
      if (o.complete) o.complete()
    },
    showLoading: (o) => calls.loading.push(o.title),
    hideLoading() {},
    getRecorderManager: () => rm,
    getSetting: (o) => o.success({ authSetting: { 'scope.record': true } }),
    authorize: (o) => o.success && o.success(),
    openSetting() {},
    getFileSystemManager: () => ({ readFile: (o) => o.success({ data: 'QUJDRA==' }) }),
    onKeyboardHeightChange: (fn) => { kb.handlers.push(fn) },
    offKeyboardHeightChange: (fn) => { kb.handlers = kb.handlers.filter((h) => h !== fn) }
  }
  return { calls, rm, kb }
}

function loadPage() {
  let cfg = null
  global.Page = (c) => { cfg = c }
  delete require.cache[require.resolve(path.join(MOBILE, 'pages/agent/index.js'))]
  require(path.join(MOBILE, 'pages/agent/index.js'))
  return cfg
}

function makePage(cfg) {
  const page = Object.assign({}, cfg)
  page.data = JSON.parse(JSON.stringify(cfg.data))
  // 和真机一致：setData 之后才回调（页面里靠回调做「清空 scrollInto 再设回」的两步滚动）
  page.setData = function (o, cb) {
    Object.assign(page.data, o)
    if (typeof cb === 'function') cb()
  }
  page.userId = 5
  page.community = '幸福里社区'
  page.seq = 0
  page.threadId = ''
  return page
}

async function main() {
  const { calls, rm, kb } = buildRuntime()
  // 先加载页面（它会 cache 一份 api 模块），再拿同一个 api 对象打桩
  const cfg = loadPage()
  const api = require(path.join(MOBILE, 'utils/api.js'))

  console.log('[1] 切换输入方式')
  {
    const p = makePage(cfg)
    p.setData({ input: '你好', canSend: true })
    ok('默认是打字模式', p.data.voiceMode === false)
    p.onToggleMode()
    ok('切到语音：voiceMode = true', p.data.voiceMode === true)
    ok('切到语音：键盘收起', calls.hideKeyboard === 1, calls.hideKeyboard)
    ok('切到语音：保留已输入的文字', p.data.input === '你好', p.data.input)
    p.onToggleMode()
    ok('切回打字：voiceMode = false', p.data.voiceMode === false)
    ok('切回打字：自动唤起键盘', p.data.inputFocus === true)
    p.onInputBlur()
    ok('失焦后 focus 复位（不会反复弹键盘）', p.data.inputFocus === false)
  }

  console.log('\n[2] 语音模式下点发送不会误解发')
  {
    const p = makePage(cfg)
    p.setData({ voiceMode: true, input: '残留文字' })
    calls.toast.length = 0
    let sent = false
    p.sendText = () => { sent = true }
    p.onSend()
    ok('不发送', sent === false)
    ok('给出提示', /按住/.test(calls.toast.join('|')), calls.toast.join('|'))
  }

  console.log('\n[3] 按住 → 上滑 → 松开取消')
  {
    const p = makePage(cfg)
    rm.started = null
    p.onVoiceStart({ touches: [{ clientY: 700 }] })
    await tick()
    ok('按住后显示录音提示', p.data.holding === true)
    ok('按住时不再有「正在听」计时字段', p.data.recordSec === undefined)
    ok('按住时不跑计时器（省 setData）', p.tick === undefined)
    ok('录音参数为 mp3 / 16k / 单声道',
      !!rm.started && rm.started.format === 'mp3' && rm.started.sampleRate === 16000
        && rm.started.numberOfChannels === 1, JSON.stringify(rm.started))
    rm.handlers.start()
    ok('录音已开始', p.recState === 'recording')
    p.onVoiceMove({ touches: [{ clientY: 600 }] })
    ok('上滑 100px 进入取消态', p.data.voiceCancel === true)
    p.onVoiceMove({ touches: [{ clientY: 690 }] })
    ok('回落到阈值内自动恢复', p.data.voiceCancel === false)
    p.onVoiceMove({ touches: [{ clientY: 600 }] })
    p.onVoiceEnd()
    ok('松手后停止录音', rm.stops >= 1)
    ok('提示条收起', p.data.holding === false)
    ok('取消标记一并清掉（不会残留“松开手指取消”）', p.data.voiceCancel === false)
    calls.toast.length = 0
    rm.handlers.stop({ duration: 3000, tempFilePath: '/tmp/a.mp3' })
    await tick()
    ok('取消态不发识别', calls.toast.includes('已取消'), calls.toast.join('|'))
  }

  console.log('\n[4] 正常按住说话 → 识别 → 自动发送')
  {
    const p = makePage(cfg)
    let voicePayload = null
    let chatPayload = null
    api.agentVoice = (payload) => {
      voicePayload = payload
      return Promise.resolve({ code: 200, data: { text: '明天早上预约助行' } })
    }
    api.agentChat = (payload) => {
      chatPayload = payload
      return Promise.resolve({ code: 200, data: { reply: '好的' } })
    }
    p.onVoiceStart({ touches: [{ clientY: 700 }] })
    await tick()
    rm.handlers.start()
    p.onVoiceEnd()
    rm.handlers.stop({ duration: 2400, tempFilePath: '/tmp/a.mp3' })
    await tick()
    ok('上传带 base64 音频', !!voicePayload && voicePayload.audio === 'QUJDRA==', JSON.stringify(voicePayload))
    ok('上传声明 mp3', !!voicePayload && voicePayload.format === 'mp3')
    ok('识别结果作为用户消息上屏',
      p.data.messages.length > 0 && p.data.messages[0].role === 'user'
        && JSON.stringify(p.data.messages[0].blocks).indexOf('明天早上预约助行') >= 0,
      JSON.stringify(p.data.messages.slice(0, 1)))
    ok('识别后自动发送给助手', !!chatPayload && chatPayload.message === '明天早上预约助行',
      JSON.stringify(chatPayload))
  }

  console.log('\n[5] 太短的录音不送识别')
  {
    const p = makePage(cfg)
    let called = 0
    api.agentVoice = () => { called += 1; return Promise.resolve({ code: 200, data: { text: 'x' } }) }
    p.onVoiceStart({ touches: [{ clientY: 700 }] })
    await tick()
    rm.handlers.start()
    p.onVoiceEnd()
    calls.toast.length = 0
    rm.handlers.stop({ duration: 400, tempFilePath: '/tmp/b.mp3' })
    await tick()
    ok('提示按住多说一会儿', calls.toast.includes('按住多说一会儿'), calls.toast.join('|'))
    ok('没有发起识别', called === 0)
  }

  console.log('\n[6] 识别服务没开通：说清原因并切回打字')
  {
    const p = makePage(cfg)
    api.agentVoice = () => Promise.resolve({ code: 501, message: '语音识别还没开通，先用打字告诉我吧' })
    p.setData({ voiceMode: true })
    p.onVoiceStart({ touches: [{ clientY: 700 }] })
    await tick()
    rm.handlers.start()
    p.onVoiceEnd()
    calls.modal.length = 0
    rm.handlers.stop({ duration: 2000, tempFilePath: '/tmp/c.mp3' })
    await tick()
    ok('弹窗说明原因', /语音识别还没开通/.test(calls.modal.join('|')), calls.modal.join('|'))
    ok('自动切回打字模式', p.data.voiceMode === false)
  }

  console.log('\n[7] 授权被拒：不录音也不卡住')
  {
    const p = makePage(cfg)
    global.wx.getSetting = (o) => o.success({ authSetting: { 'scope.record': false } })
    rm.started = null
    p.onVoiceStart({ touches: [{ clientY: 700 }] })
    await tick()
    ok('没有启动录音', rm.started === null)
    ok('提示条收起', p.data.holding === false)
  }

  console.log('\n[8] 提示条文案（按住 → 向上滑取消；滑进取消区 → 松开手指取消）')
  {
    const fs = require('fs')
    const wxml = fs.readFileSync(path.join(MOBILE, 'pages/agent/index.wxml'), 'utf8')
    ok('按住即出现提示条', /class="rec-hint"\s+wx:if="\{\{holding\}\}"/.test(wxml),
      (wxml.match(/<view class="rec-hint"[\s\S]{0,60}/) || [''])[0].replace(/\s+/g, ' '))
    ok('提示「向上滑取消」', wxml.indexOf('向上滑取消') >= 0)
    ok('取消区提示「松开手指取消」', wxml.indexOf('松开手指取消') >= 0)
    ok('不再显示「正在听」与秒数', wxml.indexOf('正在听') < 0 && wxml.indexOf('recordSec') < 0)
  }

  console.log('\n[8b] 输入区配色：整条白底栏 + 白胶囊（靠浅边勾轮廓）')
  {
    const fs = require('fs')
    const wxss = fs.readFileSync(path.join(MOBILE, 'pages/agent/index.wxss'), 'utf8')
    const block = ((wxss.match(/\.composer__input\s*\{[\s\S]*?\}/) || [''])[0])
    ok('textarea 写了 background-color', /background-color:/.test(block))
    ok('textarea 背景是白色（不是 transparent）',
      /background-color:\s*#ffffff/.test(block), block.replace(/\s+/g, ' ').slice(0, 80))
    ok('没有用 background 简写（Skyline 对 textarea 不生效）',
      !/(^|\n)\s*background:\s*/.test(block))

    const bar = ((wxss.match(/\.composer\s*\{[\s\S]*?\}/) || [''])[0])
    ok('底栏整条是白色', /background-color:\s*#ffffff/.test(bar),
      bar.replace(/\s+/g, ' ').slice(0, 90))

    const field = ((wxss.match(/\.composer__field\s*\{[\s\S]*?\}/) || [''])[0])
    ok('胶囊底是白色', /background-color:\s*#ffffff/.test(field))
    ok('胶囊有浅边：显式 border-width 1rpx（Skyline 默认 3px，不写就是粗边）',
      /border-width:\s*1rpx/.test(field))
    ok('胶囊边框给了浅灰色', /border-color:\s*#[0-9A-Fa-f]{6}/.test(field),
      (field.match(/border-color:[^;]*/) || [''])[0])
    ok('胶囊边框样式 solid（不能漏，漏了不画线）', /border-style:\s*solid/.test(field))

    const wxml = fs.readFileSync(path.join(MOBILE, 'pages/agent/index.wxml'), 'utf8')
    ok('顶部导航底色也是白（与白底栏呼应）',
      /<navigation-bar[^>]*background="#ffffff"/.test(wxml),
      (wxml.match(/<navigation-bar[^>]*/) || [''])[0].slice(0, 70))
    ok('导航文字仍是深色（白底上要读得清）',
      /<navigation-bar[^>]*color="#1c1917"/.test(wxml))
  }

  console.log('\n[9] 键盘弹起：聊天区收缩，页面不被整体顶上去')
  {
    const fs = require('fs')
    const wxml = fs.readFileSync(path.join(MOBILE, 'pages/agent/index.wxml'), 'utf8')

    ok('textarea 关掉了系统上推（adjust-position=false）',
      /adjust-position="\{\{false\}\}"/.test(wxml))
    ok('输入条按键盘高度抬起（margin-bottom 绑 kbHeight）',
      /margin-bottom: \{\{kbHeight\}\}px/.test(wxml))
    ok('键盘态不再叠一次底部安全区', /composerPadKeyboard/.test(wxml))

    const p = makePage(cfg)
    p.setData({ bodyHeight: 600 })
    const base = 600
    // 键盘态下输入条少留一截安全区（42 → 8），聊天区把这 34px 补回来，一屏总高才不变
    const padDiff = p.data.composerPadBottom - p.data.composerPadKeyboard
    p.applyKeyboard(300)
    ok('记录键盘高度', p.data.kbHeight === 300, p.data.kbHeight)
    ok('聊天区按键盘高度收缩（并把输入条省下的安全区补回来）',
      p.data.bodyHeight === base - 300 + padDiff, p.data.bodyHeight)
    ok('基准高度被记住，收起时能还原', p.baseBodyHeight === base, p.baseBodyHeight)

    // 全局监听 + textarea 事件同时到达：去重，不会连着算两次
    p.applyKeyboard(300)
    ok('同一个高度重复到达只处理一次', p.data.bodyHeight === base - 300 + padDiff, p.data.bodyHeight)
    p.onKeyboardHeight({ detail: { height: 300 } })
    ok('全局监听与 textarea 事件互为兜底且不叠加',
      p.data.bodyHeight === base - 300 + padDiff && p.data.kbHeight === 300)

    p.applyKeyboard(0)
    ok('收起键盘后还原原高度', p.data.bodyHeight === base && p.data.kbHeight === 0,
      p.data.bodyHeight)

    p.applyKeyboard(5000)
    ok('键盘高得离谱时聊天区兜底不小于 160', p.data.bodyHeight === 160, p.data.bodyHeight)
    p.applyKeyboard(0)
  }

  console.log('\n[10] 键盘弹起后贴回最后一条消息')
  {
    const p = makePage(cfg)
    p.data.messages = [
      { key: 'm1', role: 'user', blocks: [{ type: 'text', text: '明天早上帮我预约助行' }] },
      { key: 'm2', role: 'assistant', blocks: [{ type: 'text', text: '好的' }] }
    ]
    p.data.scrollInto = 'msg-m2'
    p.setData({ bodyHeight: 600 })

    // 记下 setData 轨迹，确认「清空再设回」被真的执行过
    const trail = []
    const rawSet = p.setData
    p.setData = function (o, cb) { trail.push(o.scrollInto); rawSet.call(this, o, cb) }

    p.applyKeyboard(280)
    ok('滚到最新一条（scrollInto 指向最后一条）', p.data.scrollInto === 'msg-m2', p.data.scrollInto)
    ok('同一个 id 会先清空再设回（否则不会重新滚动）',
      trail.indexOf('') >= 0, JSON.stringify(trail))

    trail.length = 0
    p.applyKeyboard(0)
    ok('收起键盘不再强制滚动（trail 里没有清空动作）', trail.indexOf('') < 0, JSON.stringify(trail))
  }

  console.log('\n[11] 全局键盘监听的生命周期')
  {
    kb.handlers.length = 0
    const p = makePage(cfg)
    p.bindKeyboard()
    ok('页面加载后注册监听', kb.handlers.length === 1, kb.handlers.length)
    p.bindKeyboard()
    ok('重复绑定只保留一份', kb.handlers.length === 1, kb.handlers.length)
    p.onUnload()
    ok('页面卸载后摘掉监听（不会残留已销毁实例）', kb.handlers.length === 0, kb.handlers.length)
  }

  console.log('\n' + (fail === 0 ? '全部通过' : '失败 ' + fail + ' 项') + '（' + pass + ' 项通过）')
  process.exit(fail === 0 ? 0 : 1)
}

main().catch((e) => { console.error(e); process.exit(1) })
