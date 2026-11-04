// 智能助手：一句话查询服务 / 订单，并生成可确认的预约草稿
const api = require('../../utils/api.js')
const nav = require('../../utils/nav.js')
const tabs = require('../../utils/tabs.js')

const safeArea = require('../../utils/safe-area.js')
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

const NAV_BAR_HEIGHT = 44     // 与 navigation-bar 组件高度一致（px）
const COMPOSER_HEIGHT = 68    // 输入区高度（px）：上下 padding 14×2 + 输入框 40，与 wxss 对应
const COMPOSER_GAP = 8        // 输入框离屏幕底边的额外留白，避免被手势条压住
const COMPOSER_PAD_FULL = safeBottom + COMPOSER_GAP   // 键盘收起时的下内边距（含安全区）
const RECORD_MIN_MS = 1000    // 少于 1 秒当作误触，不送去识别
const RECORD_MAX_MS = 30000   // 录音上限：30 秒够说清一件事，也避免上传过大
const KB_MIN_BODY = 160       // 键盘弹起后聊天区的最小高度（再小就没法看消息了）
const CANCEL_DISTANCE = 56    // 上滑超过这个距离（px）就取消这次录音
const DEFAULT_AVATAR = '/images/default-avatar.png'
const EXAMPLES = [
  '明天早上帮我预约外出陪同服务',
  '这个月我下过哪些单',
  '我的服务地址是哪',
]

/** 视口高度（px） */
function windowHeight() {
  try {
    const info = (typeof wx.getWindowInfo === 'function' && wx.getWindowInfo()) || wx.getSystemInfoSync()
    return (info && info.windowHeight) || 667
  } catch (e) {
    return 667
  }
}

/** 去掉 Markdown 里小程序渲染不了/没必要显示的标记 */
function cleanLine(line) {
  let text = String(line || '')
  text = text.replace(/^#{1,6}\s*/, '')
  text = text.replace(/^[-*]\s+/, '· ')
  text = text.replace(/\*\*(.+?)\*\*/g, '$1')
  text = text.replace(/`([^`]+)`/g, '$1')
  return text.trim()
}

/** 列宽权重按**表型**给，不按列序号 —— 两类表格都是 4 列，但语义完全不同：
 *  服务表的「编号」只占 1 个字，订单表的「服务」要占满 4 个字，用同一套权重必有一边被拆行。 */
const TABLE_FLEX = {
  // 编号 / 服务名称 / 价格 / 服务商
  service: [0.5, 1.3, 1.3, 1.5],
  // 服务 / 服务日期（含时间，最长）/ 状态 / 金额
  // 按 750rpx 屏核算（表格可用宽 604rpx，单元格左右 padding 各 8rpx，字号 24rpx = 1 汉字宽）：
  //   服务 105rpx → 内容 89rpx：刚好 3 个汉字（72rpx），第 4 个要 96rpx 放不下 → 长服务名按 3 字一行折
  //   日期 240rpx → 内容 224rpx：「2026-11-05 09:00」16 个半角字符（约 192rpx）能单行
  //   状态 130rpx / 金额 130rpx：3 字状态、¥120.00 都能单行
  // 服务列**故意不给宽**：宽到能放 4~6 字就会把日期挤成两行，一行三字反而更好认
  order: [1.05, 2.4, 1.3, 1.3],
}

/** 认表型：表头里出现「编号」是服务表；出现「状态」或「金额」是订单表；认不出就等分 */
function tableFlex(headCells) {
  const head = headCells.join('|')
  if (head.indexOf('编号') >= 0) return TABLE_FLEX.service
  if (head.indexOf('状态') >= 0 || head.indexOf('金额') >= 0) return TABLE_FLEX.order
  return null
}

/** 单元格转成带下标的对象，WXML 里用 wx:key="i" 避免重复值告警 */
function cellObjects(cells, flex) {
  return cells.map((text, i) => ({ i, text, flex: (flex && flex[i]) || 1 }))
}

function isDivider(cells) {
  return cells.length > 0 && cells.every(c => /^:?-{2,}:?$/.test(c.replace(/\s/g, '')))
}

/**
 * 极简 Markdown → 块数组：普通段落 { type:'text' } + 表格 { type:'table' }
 * 老人端只需要「能看懂 + 表格不串行」，不需要完整 Markdown 能力
 */
function parseBlocks(raw) {
  const blocks = []
  let table = null
  let flex = null      // 当前表格的列权重，由表头行决定，数据行沿用
  let buffer = []
  const flush = () => {
    const text = buffer.join('\n').trim()
    if (text) blocks.push({ type: 'text', text })
    buffer = []
  }
  String(raw || '').replace(/\r/g, '').split('\n').forEach((line) => {
    const trimmed = line.trim()
    if (/^\|.*\|$/.test(trimmed)) {
      const cells = trimmed.slice(1, -1).split('|').map(s => s.trim())
      if (!table) {
        flush()
        flex = tableFlex(cells)
        table = { type: 'table', head: cellObjects(cells, flex), rows: [] }
        blocks.push(table)
      } else if (isDivider(cells)) {
        // 表头分隔行忽略
      } else {
        table.rows.push(cellObjects(cells, flex))
      }
      return
    }
    table = null
    const text = cleanLine(trimmed)
    if (text) buffer.push(text)
    else if (buffer.length) flush()
  })
  flush()
  return blocks.length ? blocks : [{ type: 'text', text: String(raw || '') }]
}

/** 草稿卡片的展示字段（把后端草稿翻译成老人看得懂的文字） */
function draftView(draft) {
  if (!draft) return null
  const isCreate = draft.action === 'create'
  const price = draft.price == null || draft.price === ''
    ? ''
    : '¥' + Number(draft.price).toFixed(2) + (draft.unit ? '/' + draft.unit : '')
  return {
    action: draft.action || 'create',
    isCreate,
    title: isCreate ? '待确认的预约' : '待确认的取消',
    serviceName: draft.serviceName || '—',
    providerName: draft.providerName || '',
    orderNo: draft.orderNo || '',
    when: [draft.serviceDate, draft.serviceTime].filter(Boolean).join(' '),
    timeGuessed: !!draft.timeGuessed,
    address: draft.address || '',
    price,
    note: draft.note || '',
    serviceId: draft.serviceId || '',
    raw: draft
  }
}

Page({
  data: {
    statusBarHeight,
    safeBottom,
    /** 输入区底部内边距：安全区 + 一点留白，让输入框整体往上抬 */
    composerPadBottom: COMPOSER_PAD_FULL,
    /** 录音提示条距屏幕底部：输入区总高（padding + 输入框）+ 一点间隙 */
    recHintBottom: safeBottom + COMPOSER_GAP + COMPOSER_HEIGHT + 12,
    /** 键盘弹起时输入条的下内边距：那时底部安全区已被键盘盖住，只留一点缝 */
    composerPadKeyboard: COMPOSER_GAP,
    /** 键盘高度（px）：0 = 收起。输入法弹起后聊天区按它收缩、输入条按它顶上去 */
    kbHeight: 0,
    userAvatar: DEFAULT_AVATAR,
    bodyHeight: 0,
    messages: [],
    draft: null,
    input: '',
    canSend: false,
    sending: false,
    examples: EXAMPLES,
    scrollInto: '',
    showOrdersLink: false,
    /** 语音输入：false=打字，true=按住说话 */
    voiceMode: false,
    /** 切回打字时自动唤起键盘（blur 后置回 false，避免反复弹） */
    inputFocus: false,
    /** 正在按住说话 */
    holding: false,
    /** 手指上滑到了「取消」区域（只有这种情况才弹提示条） */
    voiceCancel: false
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    if (Number(userInfo.role) !== 1) {
      wx.showModal({
        title: '暂不支持',
        content: '智能助手目前只对老人账号开放，家属请使用原有功能。',
        showCancel: false,
        success: () => nav.open('/pages/main/index')
      })
      return
    }
    this.userInfo = userInfo
    this.userId = userInfo.id || userInfo.userId
    this.community = userInfo.communityName || ''
    this.seq = 0
    // 会话 ID 落到本地存储：新建会话后重进页面仍是新会话
    this.threadId = wx.getStorageSync(this.threadKey()) || ''
    this.setData({
      userAvatar: api.resolveFileUrl(userInfo.avatar) || DEFAULT_AVATAR,
      // 首屏先按「状态栏 + 导航栏 44」估算，onReady 后再用真实节点位置校正
      bodyHeight: Math.max(240, windowHeight() - statusBarHeight - NAV_BAR_HEIGHT
        - COMPOSER_HEIGHT - safeBottom - COMPOSER_GAP)
    })
    this.loadHistory()
    this.bindKeyboard()
  },

  onShow() {
    nav.reset()
  },

  onReady() {
    this.resizeBody()
  },

  onUnload() {
    nav.cancelTransition(this)
    // 全局键盘监听要摘掉，否则页面退出后回调还在（this 已销毁）
    if (this._onKb && typeof wx.offKeyboardHeightChange === 'function') {
      wx.offKeyboardHeightChange(this._onKb)
    }
    this._onKb = null
    // 页面被关掉时如果还在录音，顺手停掉，避免麦克风一直占用
    if (this.recState === 'recording' && this._rm) {
      try { this._rm.stop() } catch (e) { /* 忽略 */ }
    }
  },

  /* ---------------- 键盘 ---------------- */
  /**
   * 自己接管键盘高度，而不是让 textarea 的 adjust-position 把页面顶上去。
   * 原因：这页是「导航栏 + 定高聊天区 + 输入条」刚好撑满一屏的固定布局，
   * 系统上推页面时整块内容往上移，顶部导航和最早那条记录就被顶出屏幕
   * （也就是「问过一次后，第二次点输入框，第一次的记录被挤到上面去了」）。
   * 现在的做法：页面上推关掉，键盘多高就让聊天区矮多少、输入条抬多少，
   * 一屏总高不变 → 导航栏和已经看过的消息都不动。
   */
  bindKeyboard() {
    if (this._onKb) return
    this._onKb = (res) => this.applyKeyboard(res && res.height)
    if (typeof wx.onKeyboardHeightChange === 'function') {
      wx.onKeyboardHeightChange(this._onKb)
    }
  },

  /** textarea 的 bindkeyboardheightchange（与全局监听互为兜底，重复调用会被去重） */
  onKeyboardHeight(e) {
    this.applyKeyboard(e && e.detail && e.detail.height)
  },

  applyKeyboard(height) {
    const kb = Math.max(0, Math.round(Number(height) || 0))
    if (kb === this.data.kbHeight) return
    // 基准 = 键盘收起时的聊天区高度；resizeBody 量到真实值后会更新它
    const base = this.baseBodyHeight || (this.data.bodyHeight + this.data.kbHeight)
    this.baseBodyHeight = base
    // 键盘弹起后输入条的下内边距会从「安全区 + 缝」缩成「缝」（安全区那截已被键盘盖住，
    // 再留一次就会在输入条和键盘之间多出一条背景色空白带），输入条自己矮了多少，
    // 聊天区就要补回来多少，这样「一屏总高」始终不变。
    const padNow = kb > 0 ? COMPOSER_GAP : COMPOSER_PAD_FULL
    const body = Math.max(KB_MIN_BODY, base - kb + (COMPOSER_PAD_FULL - padNow))
    this.setData({ kbHeight: kb, bodyHeight: body }, () => {
      // 可视区变矮了：贴回最新一条，别让最后一句压在输入条下面
      if (kb > 0) this.scrollToEnd(true)
    })
  },

  /* 用真实节点位置算滚动区高度：各机型状态栏高度不同，
     硬编码「44」会让整页超出屏幕，底部输入框被挤出可视区 */
  resizeBody() {
    try {
      if (typeof wx.createSelectorQuery !== 'function') return
      const viewport = windowHeight()
      wx.createSelectorQuery()
        .select('.chat-body')
        .boundingClientRect()
        .select('.composer')
        .boundingClientRect()
        .exec((res) => {
          const body = res && res[0]
          const composer = res && res[1]
          if (!body || !composer || !composer.height || !body.top) return
          const available = Math.round(viewport - body.top - composer.height)
          // 只在结果合理时采用，异常值继续用 onLoad 的估算值兜底
          if (available > 200 && available < viewport) {
            // 存一份「键盘收起时」的基准，之后键盘弹起只在这个基准上做减法
            this.baseBodyHeight = available
            this.setData({ bodyHeight: Math.max(KB_MIN_BODY, available - this.data.kbHeight) })
          }
        })
    } catch (e) {
      // 忽略：估算值已是可用兜底
    }
  },

  /* ---------------- 会话管理（清屏 / 新建会话） ---------------- */
  threadKey() {
    return 'agent_thread_' + (this.userId || '')
  },

  persistThread(threadId) {
    if (threadId) wx.setStorageSync(this.threadKey(), threadId)
    else wx.removeStorageSync(this.threadKey())
  },

  /** 导航栏右侧「···」：清屏与新建会话都从这里进 */
  onMore() {
    if (this.data.sending) {
      wx.showToast({ title: '我还在回上一条，稍等', icon: 'none' })
      return
    }
    wx.showActionSheet({
      itemList: ['清屏（清空当前对话）', '新建会话'],
      success: (res) => {
        if (res.tapIndex === 0) this.confirmReset(false)
        else if (res.tapIndex === 1) this.confirmReset(true)
      }
    })
  },

  confirmReset(isNew) {
    wx.showModal({
      title: isNew ? '新建会话' : '清屏',
      content: isNew
        ? '将开始一段全新的对话，当前聊天记录会被清除（订单等数据不受影响）。'
        : '将清空当前对话记录（订单等数据不受影响）。',
      confirmText: '确定',
      confirmColor: '#48A888',
      success: (r) => {
        if (r.confirm) this.doReset(isNew)
      }
    })
  },

  /**
   * 清屏：保留当前会话，只删聊天记录
   * 新建会话：删掉旧记录并换一个全新的会话 ID
   */
  doReset(isNew) {
    const oldThread = this.threadId || ''
    const nextThread = isNew ? `elder-${this.userId}-${Date.now()}` : oldThread
    wx.showLoading({ title: '处理中...', mask: true })
    api.agentReset({
      userId: this.userId,
      role: 1,
      threadId: oldThread
    }).then((res) => {
      const code = res && res.code
      if (code && code !== 200) {
        wx.hideLoading()
        wx.showToast({ title: (res && res.message) || '清理失败，请重试', icon: 'none' })
        return
      }
      this.threadId = nextThread
      this.persistThread(nextThread)
      this.setData({
        messages: [],
        draft: null,
        input: '',
        canSend: false,
        showOrdersLink: false,
        scrollInto: ''
      })
      wx.hideLoading()
      wx.showToast({ title: isNew ? '已新建会话' : '已清屏', icon: 'success' })
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '网络异常，没有清成功', icon: 'none' })
    })
  },

  /* ---------------- 历史消息 ---------------- */
  loadHistory() {
    api.agentHistory(this.userId, this.community, this.threadId).then(res => {
      const data = (res && res.data) || {}
      const list = (data.messages || []).map(m => this.buildMessage(m.role, m.content))
      this.setData({ messages: list, draft: draftView(data.draft) })
      this.scrollToEnd()
    }).catch(() => {
      // 历史加载失败不阻塞聊天，用户直接发消息即可
    })
  },

  buildMessage(role, content) {
    this.seq += 1
    const blocks = parseBlocks(content)
    // 带表格的气泡要铺满可用宽度：表格在「按内容收缩」的气泡里宽度算不出来（Skyline 下会塌成 0），
    // 4 列也挤不开，所以给气泡加 msg__bubble--wide，表格才能拿到确定的宽度
    return { key: 'm' + this.seq, role, blocks, hasTable: blocks.some(b => b.type === 'table') }
  },

  appendMessage(role, content) {
    const message = this.buildMessage(role, content)
    this.setData({ messages: this.data.messages.concat([message]) })
    this.scrollToEnd()
    return message
  },

  /**
   * 滚到最新一条。用最后一条消息的 id 触发，比 scrollTop 在 Skyline 上更稳。
   * force=true 时即使 id 没变也重滚一次（键盘弹起导致聊天区变矮后要用）——
   * scroll-into-view 设同一个值不会重新触发，所以先清空、下一帧再设回去。
   */
  scrollToEnd(force) {
    const list = this.data.messages
    if (!list.length) return
    const id = 'msg-' + list[list.length - 1].key
    if (!force || this.data.scrollInto !== id) {
      this.setData({ scrollInto: id })
      return
    }
    this.setData({ scrollInto: '' }, () => this.setData({ scrollInto: id }))
  },

  /* ---------------- 输入 ---------------- */
  onInput(e) {
    const value = e.detail.value || ''
    this.setData({ input: value, canSend: !!value.trim() && !this.data.sending })
  },

  /** blur 之后把 focus 复位，否则每次重渲染都会重新弹键盘 */
  onInputBlur() {
    if (this.data.inputFocus) this.setData({ inputFocus: false })
    // 兜底：个别机型收起键盘不回传 0，失焦后确认一次，
    // 否则页面会一直停在「聊天区被压缩」的状态
    if (this.data.kbHeight > 0) {
      setTimeout(() => {
        if (this.data.kbHeight > 0) this.applyKeyboard(0)
      }, 260)
    }
  },

  /** 左侧按钮：打字 ⇄ 按住说话。切语音先收键盘，切回打字自动唤起键盘 */
  onToggleMode() {
    if (this.data.sending) {
      wx.showToast({ title: '我还在回上一条，稍等', icon: 'none' })
      return
    }
    if (!this.data.voiceMode) {
      if (typeof wx.hideKeyboard === 'function') wx.hideKeyboard({ fail: () => {} })
      this.setData({ voiceMode: true, inputFocus: false })
      return
    }
    this.setData({ voiceMode: false, inputFocus: true })
  },

  /* ---------------- 按住说话 ---------------- */
  /** 懒创建录音管理器：回调只注册一次，避免重复触发 */
  recorder() {
    if (this._rm !== undefined) return this._rm
    this._rm = null
    if (typeof wx.getRecorderManager !== 'function') return this._rm
    const rm = wx.getRecorderManager()
    rm.onStart(() => {
      this.recState = 'recording'
      // 手指在录音真正开始前就松开了：立刻停，别多录一段
      if (this.pendingStop) {
        this.pendingStop = false
        try { rm.stop() } catch (e) { /* 忽略 */ }
      }
    })
    rm.onStop((res) => {
      this.recState = 'idle'
      this.handleRecordStop(res)
    })
    rm.onError(() => {
      this.recState = 'idle'
      this.setData({ holding: false, voiceCancel: false })
      wx.showToast({ title: '录音没成功，请再按一次', icon: 'none' })
    })
    this._rm = rm
    return rm
  },

  /** scope.record 授权：第一次弹系统框，被拒过就引导去设置页 */
  ensureRecordAuth() {
    return new Promise((resolve) => {
      if (typeof wx.authorize !== 'function') return resolve(true)
      wx.getSetting({
        success: (res) => {
          const status = (res.authSetting || {})['scope.record']
          if (status === true) return resolve(true)
          if (status === false) {
            wx.showModal({
              title: '需要麦克风权限',
              content: '打开麦克风后才能用语音说话，去设置里允许一下就行。',
              confirmText: '去设置',
              confirmColor: '#48A888',
              success: (r) => { if (r.confirm) wx.openSetting({ fail: () => {} }) },
              complete: () => resolve(false)
            })
            return
          }
          wx.authorize({
            scope: 'scope.record',
            success: () => resolve(true),
            fail: () => {
              wx.showToast({ title: '没拿到麦克风权限，可以先用打字', icon: 'none' })
              resolve(false)
            }
          })
        },
        fail: () => resolve(true)
      })
    })
  },

  onVoiceStart(e) {
    if (this.data.sending) {
      wx.showToast({ title: '我还在回上一条，稍等', icon: 'none' })
      return
    }
    const touch = (e.touches && e.touches[0]) || {}
    this.voiceStartY = touch.clientY || 0
    this.voiceStartAt = Date.now()
    this.pendingStop = false
    this.cancelVoice = false
    this.setData({ holding: true, voiceCancel: false })

    const rm = this.recorder()
    if (!rm) {
      this.endVoice()
      wx.showToast({ title: '当前环境不支持录音', icon: 'none' })
      return
    }
    this.ensureRecordAuth().then((ok) => {
      if (!ok) {
        this.endVoice()
        return
      }
      // 授权弹窗期间手指早就松开了：这次不录，等下一次按住
      if (!this.data.holding) return
      this.recState = 'starting'
      try {
        rm.start({
          duration: RECORD_MAX_MS,
          sampleRate: 16000,
          numberOfChannels: 1,
          encodeBitRate: 32000,
          format: 'mp3'
        })
      } catch (err) {
        this.endVoice()
        wx.showToast({ title: '录音没启动成功，请再按一次', icon: 'none' })
      }
    })
  },

  /** 上滑超过阈值进入「松开取消」 */
  onVoiceMove(e) {
    if (!this.data.holding) return
    const touch = (e.touches && e.touches[0]) || {}
    const y = touch.clientY || 0
    const cancel = (this.voiceStartY - y) > CANCEL_DISTANCE
    if (cancel !== this.data.voiceCancel) this.setData({ voiceCancel: cancel })
  },

  onVoiceEnd() {
    this.cancelVoice = !!this.data.voiceCancel
    this.setData({ holding: false, voiceCancel: false })
    if (this.recState === 'recording' && this._rm) {
      try { this._rm.stop() } catch (e) { /* 忽略 */ }
    } else if (this.recState === 'starting') {
      // 还没真正开始录：等 onStart 里立刻停
      this.pendingStop = true
    }
  },

  /** 录音停止：太短 / 取消的判断都在这里，之后交给识别 */
  handleRecordStop(res) {
    const duration = (res && res.duration) || (Date.now() - (this.voiceStartAt || Date.now()))
    const cancel = this.cancelVoice
    this.cancelVoice = false
    if (cancel) {
      wx.showToast({ title: '已取消', icon: 'none' })
      return
    }
    if (duration < RECORD_MIN_MS) {
      wx.showToast({ title: '按住多说一会儿', icon: 'none' })
      return
    }
    const filePath = res && res.tempFilePath
    if (!filePath) {
      wx.showToast({ title: '没录到声音，请再试一次', icon: 'none' })
      return
    }
    this.transcribe(filePath)
  },

  /** 录音 → 文字：音频交给 9010 的 /agent/voice（识别服务在服务端配置） */
  transcribe(filePath) {
    wx.showLoading({ title: '正在识别...', mask: true })
    const send = (base64) => {
      api.agentVoice({ userId: this.userId, role: 1, audio: base64, format: 'mp3' })
        .then((res) => this.handleVoiceText(res))
        .catch(() => {
          wx.hideLoading()
          this.voiceFallback('网络不太稳定，没听清')
        })
    }
    try {
      wx.getFileSystemManager().readFile({
        filePath,
        encoding: 'base64',
        success: (file) => send(file.data),
        fail: () => {
          wx.hideLoading()
          wx.showToast({ title: '录音读不出来，请再试一次', icon: 'none' })
        }
      })
    } catch (e) {
      wx.hideLoading()
    }
  },

  handleVoiceText(res) {
    wx.hideLoading()
    const code = res && res.code
    if (code && code !== 200) {
      this.voiceFallback((res && res.message) || '语音识别暂时用不了')
      return
    }
    const text = String(((res && res.data) || {}).text || '').trim()
    if (!text) {
      this.voiceFallback('没听清您说什么')
      return
    }
    this.setData({ input: text, canSend: !this.data.sending })
    this.sendText(text)
  },

  /** 语音走不通时说清原因，并自动切回打字，别让人卡在「按住说话」 */
  voiceFallback(message) {
    wx.showModal({
      title: '语音没听清',
      content: message + '，可以先用打字告诉我。',
      showCancel: false,
      confirmText: '好',
      confirmColor: '#48A888',
      success: () => this.setData({ voiceMode: false })
    })
  },

  /** 录音状态复位（没真正开始录时用） */
  endVoice() {
    this.recState = 'idle'
    this.pendingStop = false
    this.setData({ holding: false, voiceCancel: false })
  },

  onExampleTap(e) {
    const text = e.currentTarget.dataset.text || ''
    this.setData({ input: text, canSend: !this.data.sending })
    this.sendText(text)
  },

  onSend() {
    if (this.data.voiceMode) {
      wx.showToast({ title: '按住「按住 说话」就能发给我', icon: 'none' })
      return
    }
    this.sendText(this.data.input)
  },

  sendText(raw) {
    const text = String(raw || '').trim()
    if (!text || this.data.sending) return
    this.appendMessage('user', text)
    this.setData({ input: '', canSend: false, sending: true, showOrdersLink: false })
    wx.showLoading({ title: '思考中...', mask: true })
    api.agentChat({
      userId: this.userId,
      role: 1,
      message: text,
      community: this.community,
      threadId: this.threadId || ''
    }).then(res => {
      this.handleReply(res)
    }).catch(() => {
      this.appendMessage('assistant', '网络好像有点问题，请稍后再试一次。')
    }).then(() => {
      wx.hideLoading()
      this.setData({ sending: false, canSend: !!this.data.input.trim() })
    })
  },

  handleReply(res) {
    const code = res && res.code
    if (code && code !== 200) {
      this.appendMessage('assistant', (res && res.message) || '没有处理成功，请再说一次。')
      return
    }
    const data = (res && res.data) || {}
    if (data.reply) this.appendMessage('assistant', data.reply)
    else if (data.draft) this.appendMessage('assistant', '我整理好了信息，请确认下面这张卡片。')
    this.setData({ draft: draftView(data.draft) })
    if (data.threadId && data.threadId !== this.threadId) {
      this.threadId = data.threadId
      this.persistThread(data.threadId)
    }
  },

  /* ---------------- 草稿确认 ---------------- */
  onConfirmDraft() {
    this.approve(true)
  },

  onCancelDraft() {
    this.approve(false)
  },

  approve(approved) {
    if (this.data.sending) return
    this.setData({ sending: true })
    wx.showLoading({ title: approved ? '提交中...' : '取消中...', mask: true })
    api.agentApprove({
      userId: this.userId,
      role: 1,
      approved,
      threadId: this.threadId || ''
    }).then(res => {
      const code = res && res.code
      const data = (res && res.data) || {}
      if (code && code !== 200) {
        this.appendMessage('assistant', (res && res.message) || '操作没有成功，请稍后再试。')
        return
      }
      this.setData({ draft: draftView(data.draft) })
      if (data.reply) {
        this.appendMessage('assistant', data.reply)
        if (approved && /订单号|已下单/.test(data.reply)) {
          this.setData({ showOrdersLink: true })
        }
      }
    }).catch(() => {
      this.appendMessage('assistant', '网络异常，操作可能没有提交成功，请去「订单」页确认一下。')
    }).then(() => {
      wx.hideLoading()
      this.setData({ sending: false })
    })
  },

  /* 去预约页手动改：把草稿里的服务、日期、时间带过去，页面会直接展开预约弹层 */
  onEditDraft() {
    const draft = this.data.draft
    if (!draft || !draft.serviceId) return
    const raw = draft.raw || {}
    const query = [
      'id=' + encodeURIComponent(draft.serviceId),
      'prefillDate=' + encodeURIComponent(raw.serviceDate || ''),
      'prefillTime=' + encodeURIComponent(raw.serviceTime || ''),
      'prefillRemark=' + encodeURIComponent(raw.note || ''),
      'autoBook=1'
    ].join('&')
    nav.open('/pages/service-detail/index?' + query)
  },

  onOpenOrders() {
    tabs.go('orders')
  }
})
