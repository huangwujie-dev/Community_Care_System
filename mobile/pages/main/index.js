// pages/main/index.js —— 主容器页：4 个底部 pane tab 由一个横向 swiper 承载，
//                        紧急求助（SOS）不占 swiper 页，点底栏时作为覆盖层在容器内原地展开
//
// 交互定位：
//   - 跟手：swiper 原生 1:1 跟手指滑动，滑到一半松手自动回弹到原页
//   - 顺滑：**拖动全程不跑任何 JS**（不在 touchmove 里 setData），位移完全由原生层处理，
//     松手后的回弹/切页动画也由 swiper 自己完成
//   - 保状态：页面不再重建，切回来时列表/滚动位置/搜索词都还在
//   - 跨页瞬切：底部导航跨多页（如首页→我的）直接落位，不滑过中间几页
//
// 复用方式：5 个 tab 页的代码仍是唯一真源（pages/<name>/index.*），
// 由 scripts/gen-tab-panes.cjs 生成 components/tab-pages/<name> 组件在 swiper 里加载。

const { TABS, PANES, paneIndexOfKey } = require('../../utils/tabs.js')
const nav = require('../../utils/nav.js')
const { getSafeArea } = require('../../utils/safe-area.js')

// swiper 相邻页切换/松手回弹的动画时长(ms)
const DURATION = 260
// 跨多页跳转使用的「瞬时」时长(ms)，配合 withAnimation=false 双保险
const JUMP_DURATION = 1
//
// 为什么跨页要单独处理：
//   swiper 承载了 4 个 pane，改 current 时**会从当前页一路滑过中间所有页**——从「首页」
//   点「我的」会先扫过 订单/健康，用户看到的就是「闪到订单页」。
//
// 关掉这段过渡的可靠开关是 Skyline 特有的属性（官方文档「Skyline 特有属性」）：
//   scroll-with-animation  boolean  默认 true   「改变 current 时使用动画过渡」(2.29.0+)
//   https://developers.weixin.qq.com/miniprogram/dev/component/swiper.html
// 为什么不能只靠 duration：Skyline 下 duration 只对「JS 改 current」生效、手势滑动恒用默认
// 值，且社区实测 duration=0 会让 swiper 切不过去（故取 1）。所以以 withAnimation 为主开关。

// pane 的组件 id（下标与 PANES 一致），供 selectComponent 精确驱动生命周期
const PANE_IDS = ['pane-home', 'pane-orders', 'pane-health', 'pane-profile']

// 不占 swiper 页的入口：紧急求助（覆盖层，见 __goTab / openSos）
const SOS_KEY = 'sos'
const SOS_ID = 'pane-sos'
// 覆盖层滑入/滑出时长(ms)：与 .sos-layer 的 transition 保持一致
const SOS_ANIM_MS = 280
// 「先让它可见、下一帧再切 class」的间隔(ms)：足够跨一帧，又不至于被感知为延迟
const SOS_NEXT_TICK = 30

// 智能助手悬浮球距屏幕底部（rpx，不含手机底部安全区）：
//   默认 = 底栏内容高 100rpx + 间距 32rpx
//   健康 tab = 该页底部有通栏「添加记录」按钮（bottom 120rpx + 自身高 20+88+20=128rpx），
//              球必须抬到按钮上沿再留 32rpx，否则会压在按钮右端、把那块的点击吃掉
const FAB_BOTTOM_RPX = 132
const FAB_BOTTOM_HEALTH_RPX = 280
// 球的直径 / 距右边缘留白(rpx)、距屏幕四边的最小留白(px)
const FAB_SIZE_RPX = 112
const FAB_MARGIN_RPX = 32
const FAB_PAD = 8
// 手指位移超过这个值(px)才算「拖动」：老人手指会抖，纯点击不该被当成拖拽
const FAB_DRAG_START_PX = 6
// 用户拖到的位置（跨启动保留）。存 px，读回时按当前屏幕做一次夹取，
// 换机型/横竖屏导致越界也不会把球甩到屏幕外。
const FAB_POS_KEY = 'agent_fab_pos_v1'

/** 数值夹取 */
function clamp(n, min, max) {
  if (max < min) return min
  return Math.min(Math.max(n, min), max)
}

/**
 * 取触摸点坐标：优先 clientX/clientY，个别基础库只给 pageX/pageY。
 * 拖动只用「位移增量」，所以两者混用也无所谓，只要同一次手势里取法一致。
 */
function touchPoint(e) {
  const t = (e && e.touches && e.touches[0]) || {}
  return {
    x: t.clientX != null ? t.clientX : (t.pageX || 0),
    y: t.clientY != null ? t.clientY : (t.pageY || 0)
  }
}

/** 读取上次拖到的位置；没拖过 / 数据坏了都返回 null（走默认右下角） */
function readFabPos() {
  try {
    const p = wx.getStorageSync(FAB_POS_KEY)
    if (p && typeof p.left === 'number' && typeof p.top === 'number') {
      return { left: p.left, top: p.top }
    }
  } catch (e) { /* 读不到就当没拖过 */ }
  return null
}

/** rpx → px：悬浮球的 bottom 必须是像素值（要让开手机底部安全区，不能用 rpx 近似） */
function rpxToPx(n) {
  try {
    const win = (typeof wx.getWindowInfo === 'function' && wx.getWindowInfo()) || wx.getSystemInfoSync()
    return Math.round((n * win.windowWidth) / 750)
  } catch (e) {
    return Math.round(n / 2)   // 兜底：按 375px 宽的机型换算
  }
}

/** 当前页 + 左右相邻页标记为已挂载：拖动时相邻页已经有内容，不会滑出一片空白 */
function markMounted(prev, i) {
  const out = (prev || []).slice()
  while (out.length < PANES.length) out.push(false)
  ;[i - 1, i, i + 1].forEach((k) => {
    if (k >= 0 && k < PANES.length) out[k] = true
  })
  return out
}

Page({
  data: {
    tabs: TABS,
    // 首帧先用「瞬时」时长：onLoad 可能把 index 从默认 0 直接落到目标 tab
    // （例如从首页头像进入「我的」），此时若已开启动画就会一路滑过中间页。
    // onReady 后再恢复成 DURATION，供后续相邻页切换使用。
    duration: JUMP_DURATION,
    // 「改 current 时是否走过渡动画」（Skyline 的 scroll-with-animation）。
    // 首帧同样关掉：首屏那次落位也必须是无动画的瞬切。
    withAnimation: false,
    index: 0,
    currentKey: PANES[0].key,
    // 紧急求助覆盖层：sosOpen=是否在屏幕内（控制滑入/滑出），sosVisible=是否 display（动画期间仍可见），
    // sosMounted=首次展开后组件常驻（切走不销毁 → 来回切换不卡、也不会重复上报）
    sosOpen: false,
    sosVisible: false,
    sosMounted: false,
    // 覆盖层「稳定展开」后才隐藏 swiper；快速来回切换时不隐藏（见 scheduleSwiperHide）
    swiperHidden: false,
    // 惰性挂载：只挂当前页与相邻页（最多 3 个），避免一次渲染全部 tab 的内容
    mounted: markMounted([], 0),
    // 智能助手悬浮球：isElderly 控制显隐（家属端不开放智能助手），
    // fabLeft / fabTop 是球左上角相对屏幕左上角的像素值（可拖到任意位置），
    // fabDragging 只在拖动中为 true（用来临时关掉点击缩放反馈）
    isElderly: false,
    fabLeft: 0,
    fabTop: 0,
    fabDragging: false
  },

  onLoad(options) {
    const opts = options || {}
    // 悬浮球定位先算：onLoad 后面有 SOS 深链的早退分支，放在前面才不会漏掉
    this.setupAgentFab()
    // 深链 ?tab=sos：直接把紧急求助覆盖层展开（同样是容器内原地展开，底栏不重建）
    if (opts.tab === SOS_KEY) {
      // 深链直达：首帧就带 --open，不会播动画（直接就位）
      this.setData({
        sosVisible: true,
        sosOpen: true,
        sosMounted: true,
        swiperHidden: true,
        currentKey: SOS_KEY
      })
      return
    }
    // 只认 pane tab（首页/订单/健康/我的）；SOS 等独立入口不占 swiper 页
    const found = paneIndexOfKey(opts.tab)
    const index = found < 0 ? 0 : found
    this.setData({
      index,
      currentKey: PANES[index].key,
      mounted: markMounted([], index)
    }, () => {
      // 球的位置依赖当前 tab（健康页要抬高），落位后补算一次
      this.applyFabPos(PANES[index].key)
    })
  },

  /** 首帧渲染完成后再打开切页动画（首帧必须是无动画的瞬时落位） */
  onReady() {
    this.setData({ duration: DURATION, withAnimation: true })
  },

  /** 返回本页 / 首次进入：通知当前 pane（等价页面 onShow），返回时刷新列表 */
  onShow() {
    if (this.data.sosOpen) this.notifySosShow()
    else this.notifyShow(this.data.index)
  },

  /** 离开容器（push 了二级页）：通知当前 pane（等价页面 onHide），取消待执行刷新 */
  onHide() {
    if (this.data.sosOpen) this.notifySosHide()
    else this.notifyPaneHide(this.data.index)
  },

  onUnload() {
    if (this._durTimer) {
      clearTimeout(this._durTimer)
      this._durTimer = null
    }
    this._sosWant = false
    this.clearSosTimers()
  },

  /* ---------------- 智能助手悬浮球 ---------------- */

  /**
   * 计算悬浮球位置与显隐。
   * 底栏是 fixed + padding-bottom: env(safe-area-inset-bottom)，但 Skyline 真机上
   * env() 经常返回 0（见 utils/safe-area.js 的说明），所以底部安全区统一用 JS 取纯像素。
   *
   * 定位方式：球用 left/top（像素）写在行内，坐标以屏幕左上角为原点 —— 因为
   * navigationStyle:custom + .tabs-root 100vh，页面左上角就是屏幕左上角，
   * 触摸事件的 clientX/clientY 与此同一套坐标（拖动只用位移增量，不受偏差影响）。
   * 这样拖动时只需改 left/top，不必在 right/bottom 与 left/top 之间来回换算。
   */
  setupAgentFab() {
    let role = 0
    try {
      const u = wx.getStorageSync('userInfo') || {}
      role = Number(u.role)
    } catch (e) {
      role = 0
    }
    // 智能助手只对老人端开放（与 pages/agent/index 的 onLoad 判断保持一致）
    const isElderly = role === 1
    const { statusBarHeight, safeBottom } = getSafeArea()

    let W = 375
    let H = 667
    try {
      const win = (typeof wx.getWindowInfo === 'function' && wx.getWindowInfo()) || wx.getSystemInfoSync()
      W = win.windowWidth || W
      H = win.windowHeight || H
    } catch (e) { /* 取不到就按 375×667 兜底，位置最多偏一点，不影响可拖 */ }

    const size = rpxToPx(FAB_SIZE_RPX)
    // 底栏总高（内容 100rpx + 底部安全区）：球最多压到它上沿，否则会盖住 tab 图标
    const tabBarH = rpxToPx(100) + safeBottom

    this._fab = { W, H, size, safeBottom }
    // 可拖范围：不遮状态栏、不压底栏，左右各留 FAB_PAD
    this._fabMinLeft = FAB_PAD
    this._fabMaxLeft = Math.max(FAB_PAD, W - size - FAB_PAD)
    this._fabMinTop = statusBarHeight + FAB_PAD
    this._fabMaxTop = Math.max(this._fabMinTop, H - tabBarH - FAB_PAD - size)

    // 上次拖到的位置：拖过就一直是用户的摆法（切 tab、重进小程序都不回默认角）
    this._fabPos = readFabPos()

    this.setData({ isElderly })
    this.applyFabPos(this.data.currentKey)
  },

  /**
   * 按当前 tab 落位。优先用用户拖到的位置；没拖过才用默认角。
   * 默认角随 tab 变：健康页底部有通栏「添加记录」按钮，球贴底栏会压在按钮右端。
   */
  applyFabPos(key) {
    const f = this._fab
    if (!f) return
    let left
    let top
    if (this._fabPos) {
      left = this._fabPos.left
      top = this._fabPos.top
    } else {
      left = f.W - rpxToPx(FAB_MARGIN_RPX) - f.size
      const bottom = rpxToPx(key === 'health' ? FAB_BOTTOM_HEALTH_RPX : FAB_BOTTOM_RPX) + f.safeBottom
      top = f.H - bottom - f.size
    }
    this.setData({
      fabLeft: clamp(left, this._fabMinLeft, this._fabMaxLeft),
      fabTop: clamp(top, this._fabMinTop, this._fabMaxTop)
    })
  },

  /** 按住球：记下起点，用于算位移增量 */
  onFabTouchStart(e) {
    const p = touchPoint(e)
    this._fabDrag = {
      x: p.x,
      y: p.y,
      left: this.data.fabLeft,
      top: this.data.fabTop,
      moved: false
    }
  },

  /** 拖动：改 left/top，并夹在可拖范围内（拖到边上就贴边停住，不会拖丢） */
  onFabTouchMove(e) {
    const d = this._fabDrag
    if (!d) return
    const p = touchPoint(e)
    const dx = p.x - d.x
    const dy = p.y - d.y
    // 小抖动不算拖动：否则老人轻点一下，球会莫名其妙挪几像素
    if (!d.moved && Math.abs(dx) < FAB_DRAG_START_PX && Math.abs(dy) < FAB_DRAG_START_PX) return
    if (!d.moved) {
      d.moved = true
      // 关掉点击缩放反馈，拖动时球保持原大小、跟着手指走
      this.setData({ fabDragging: true })
    }
    const left = clamp(d.left + dx, this._fabMinLeft, this._fabMaxLeft)
    const top = clamp(d.top + dy, this._fabMinTop, this._fabMaxTop)
    // 已经贴到边上、位置没变就别 setData，省掉无意义的渲染
    if (left === this.data.fabLeft && top === this.data.fabTop) return
    this.setData({ fabLeft: left, fabTop: top })
  },

  /** 松手：真拖动过就记住新位置（跨启动保留），并挡掉系统随后补发的 tap */
  onFabTouchEnd() {
    const d = this._fabDrag
    this._fabDrag = null
    if (!d || !d.moved) return   // 只是轻点：交给 bindtap 打开智能助手
    this.setData({ fabDragging: false })
    this._fabPos = { left: this.data.fabLeft, top: this.data.fabTop }
    try {
      wx.setStorageSync(FAB_POS_KEY, this._fabPos)
    } catch (e) { /* 存不上也不影响本次使用，下次启动回默认角 */ }
    // 拖动结束时系统可能仍补发一次 tap，这里打时间戳挡掉
    this._fabDragEndAt = Date.now()
  },

  /** 点悬浮球：打开智能助手二级页；返回后仍停在当前 tab（容器不重建） */
  onAgentFab() {
    // 刚拖完手抬起时可能补发 tap：别让「拖一下」变成「打开助手」
    if (Date.now() - (this._fabDragEndAt || 0) < 320) return
    nav.open('/pages/agent/index')
  },

  /* ---------------- 切换 ---------------- */

  /** tabBar 点击（tabs.go 在容器内会调用到这里）：原地切页 / 展开覆盖层，不重建页面 */
  __goTab(key) {
    const i = paneIndexOfKey(key)
    if (i < 0) {
      // 不占 swiper 页的入口（SOS）：作为覆盖层在容器内展开，底栏保持原实例
      if (key === SOS_KEY) this.openSos()
      return
    }
    // 从紧急求助切回普通 tab：收起覆盖层（滑出动画与 swiper 落位同时进行）
    this.closeSos()
    if (!this.switchTo(i)) {
      // 已在第 i 页（最常见的就是「在本页点开呼叫、再点回本页」）：switchTo 不会重复切页，
      // 但 currentKey 早被 openSos 改成了 sos —— 必须显式恢复，否则底栏高亮会卡在「呼叫」上，
      // 再点同一个 tab 也永远走这条早退分支（表现为「点了没反应、切不动」）。
      this.setData({ currentKey: PANES[i].key })
      this.applyFabPos(PANES[i].key)
      this.notifyShow(i)
    }
  },

  /**
   * 展开紧急求助覆盖层（从下方滑入）。
   * 连点安全的关键三点：
   *   1) 任何时刻重复调用都幂等，且**先清掉所有待执行的定时器**再判断当前状态；
   *   2) 滑入不依赖 setData 回调（回调在快速连点时会排队堆积，曾导致「点了没反应」）；
   *   3) 用 _sosWant 记录「最后一次点击的意图」，延迟生效的那一步只认最新意图。
   */
  openSos() {
    this._sosWant = true
    // 清掉「待滑入 / 待隐藏 / 待隐藏 swiper」三个定时器，避免旧意图与新点击打架
    this.clearSosTimers()

    if (this.data.sosOpen) return   // 已展开：什么都不用做

    this.notifyPaneHide(this.data.index)
    this.setData({ currentKey: SOS_KEY, swiperHidden: false })

    if (this.data.sosVisible) {
      // 组件还在（刚滑出去、还没被 hidden）：直接滑回来，动画从当前位置接着走
      this.setData({ sosOpen: true })
      this.notifySosShow()
      this.scheduleSwiperHide()
      return
    }
    // 首次：先挂载并可见（此刻 transform 还在屏幕外），下一帧再切 open 触发 transition
    this.setData({ sosMounted: true, sosVisible: true })
    this._sosOpenTimer = setTimeout(() => {
      this._sosOpenTimer = null
      if (!this._sosWant) return    // 期间已改主意点了别的 tab
      this.setData({ sosOpen: true })
      this.notifySosShow()
      this.scheduleSwiperHide()
    }, SOS_NEXT_TICK)
  },

  /** 收起覆盖层（滑出）；动画走完再 display:none，避免在屏幕外继续参与渲染 */
  closeSos() {
    this._sosWant = false
    // 关键：旧的 closeSos 在这里有 `if (!sosOpen) return` 的早退 ——
    // 首次展开的那一帧 sosOpen 还是 false（要等下一帧才置 true），
    // 于是「点呼叫后立刻点订单」时收起被整个跳过，随后覆盖层又被延迟的逻辑拉回来，
    // 表现就是快速来回切换会卡住、切不走。这里清完定时器后按「是否曾展开」判断。
    this.clearSosTimers()
    if (!this.data.sosOpen && !this.data.sosVisible) return

    this.setData({ sosOpen: false, swiperHidden: false })
    this._sosHideTimer = setTimeout(() => {
      this._sosHideTimer = null
      if (this.data.sosOpen) return   // 期间又被点开了（连点）就不隐藏
      this.setData({ sosVisible: false })
    }, SOS_ANIM_MS + 20)
  },

  /** 清掉覆盖层相关的全部待执行定时器（_sosWant 由调用方自己设置） */
  clearSosTimers() {
    if (this._sosOpenTimer) {
      clearTimeout(this._sosOpenTimer)
      this._sosOpenTimer = null
    }
    if (this._sosHideTimer) {
      clearTimeout(this._sosHideTimer)
      this._sosHideTimer = null
    }
    if (this._swiperHideTimer) {
      clearTimeout(this._swiperHideTimer)
      this._swiperHideTimer = null
    }
  },

  /**
   * 覆盖层「稳定展开」后才隐藏 swiper（省渲染）。
   * 延迟到动画结束之后：快速来回切换时这个定时器会被 clearSosTimers 清掉，
   * swiper 从头到尾不做 display 切换 —— 这正是之前「来回点会卡住」的另一个诱因
   * （Skyline 下 swiper 从 display:none 恢复后对 current 变化的响应会丢）。
   */
  scheduleSwiperHide() {
    if (this._swiperHideTimer) clearTimeout(this._swiperHideTimer)
    this._swiperHideTimer = setTimeout(() => {
      this._swiperHideTimer = null
      if (this.data.sosOpen) this.setData({ swiperHidden: true })
    }, SOS_ANIM_MS + 40)
  },


  /**
   * 原地切到第 i 个 tab（不做页面重建）。
   * · 相邻页（|Δ|=1）：保留 DURATION，像滑动一样平滑过渡
   * · 跨多页（|Δ|>1）：先关掉「改 current 的过渡」(scroll-with-animation=false) 再改 current
   *   —— 否则 swiper 会从当前页一路滑过中间几页，看起来就像「闪到了中间那一页」
   * @returns {boolean} 是否发生了切页
   */
  switchTo(i) {
    const from = this.data.index
    if (i === from) return false
    this.notifyPaneHide(from)

    const commit = () => {
      this.setData({
        index: i,
        currentKey: PANES[i].key,
        mounted: markMounted(this.data.mounted, i)
      }, () => {
        this.notifyShow(i)
        // 换 tab 后球要按新页规则落位（没拖过时健康页会抬高）
        this.applyFabPos(PANES[i].key)
        this.restoreAnimation()
      })
    }

    if (Math.abs(i - from) > 1) {
      // 分两拍：先让 swiper 进入「无过渡」状态（withAnimation=false + duration 压到最小），
      // 下一拍再改 current —— 这一次才直接落位、不扫过中间页
      this.setData({ withAnimation: false, duration: JUMP_DURATION }, commit)
    } else {
      commit()
    }
    return true
  },

  /**
   * 恢复切页过渡（只有跨页跳转那一帧临时关掉；窗口开得足够短，不影响手势回弹与相邻页切换）
   */
  restoreAnimation() {
    if (this._durTimer) {
      clearTimeout(this._durTimer)
      this._durTimer = null
    }
    if (this.data.withAnimation && this.data.duration === DURATION) return
    this._durTimer = setTimeout(() => {
      this._durTimer = null
      this.setData({ duration: DURATION, withAnimation: true })
    }, 120)
  },

  /** swiper 切页完成（手指滑动；手指滑动永远是相邻页，不需要动 duration） */
  onSwiperChange(e) {
    const i = (e.detail && e.detail.current) || 0
    if (i === this.data.index) return
    this.notifyPaneHide(this.data.index)
    this.setData({
      index: i,
      currentKey: PANES[i].key,
      mounted: markMounted(this.data.mounted, i)
    }, () => {
      this.notifyShow(i)
      this.applyFabPos(PANES[i].key)
    })
  },

  notifyShow(i) {
    // 返回容器即解锁导航，保证「返回后立刻点另一个卡片」一定有效
    nav.reset()
    const id = PANE_IDS[i]
    if (!id) return
    setTimeout(() => {
      const pane = this.selectComponent('#' + id)
      if (pane && typeof pane.__paneShow === 'function') pane.__paneShow()
    }, 0)
  },

  notifyPaneHide(i) {
    const id = PANE_IDS[i]
    if (!id) return
    const pane = this.selectComponent('#' + id)
    if (pane && typeof pane.__paneHide === 'function') pane.__paneHide()
  },

  /** 紧急求助覆盖层：展开 / 从二级页返回时刷新（等价页面 onShow） */
  notifySosShow() {
    nav.reset()
    setTimeout(() => {
      const pane = this.selectComponent('#' + SOS_ID)
      if (pane && typeof pane.__paneShow === 'function') pane.__paneShow()
    }, 0)
  },

  notifySosHide() {
    const pane = this.selectComponent('#' + SOS_ID)
    if (pane && typeof pane.__paneHide === 'function') pane.__paneHide()
  }
})
