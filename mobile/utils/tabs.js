// utils/tabs.js —— 底部 tab 页配置 + 切换入口 + 左右滑动切页手势
//
// 背景：本项目用自定义 tabBar（navigationStyle: custom）。切页有两种落点：
//   1) 容器页 pages/main/index —— 4 个 pane tab 以横向 swiper 承载，支持跟手左右滑动
//   2) 独立页 —— 深链直达/二级页跳转时仍可用（不再有滑动）
// 本模块收敛三件事，避免配置散落多处：
//   1) TABS         底部 5 个入口的 key / 文案 / 图标 / 路径（tab-bar 组件与手势共用）
//   2) go(key)      统一切页入口：pane → 容器内原地切页；非 pane → 打开二级页 / 直接拨号
//   3) onTabTouch*  独立 tab 页上的左右滑动兜底手势（容器内不使用，由 swiper 原生接管）

const api = require('./api.js')
const nav = require('./nav.js')

// 底栏 5 个入口：首页 / 订单 / 助手 / 健康 / 我的
//
// 中间那颗「助手」不是 swiper 页（pane: false）：
//   · 它在底栏上是一枚凸出栏沿的机器人圆章（见 components/tab-bar 的 .tabbar-item--raised）
//   · 点它打开智能助手二级页 /pages/agent/index，返回后仍停在原来那一页（容器不重建）
//   · 它不参与左右滑动：swiper 只有 首页/订单/健康/我的 4 页，滑动链就是这 4 页的顺序
//
// 家属端例外：智能助手只对老人开放，家属端中间那颗沿用改造前的「呼叫」——
//   同一位置、同样的凸起形态，只是圆章是红色电话、点一下直接拨社区服务商电话。
//   真正的紧急求助页 /pages/emergency/index 仍在（首页左上角「呼叫」图标进入）。
const AGENT = {
  key: 'agent',
  label: '助手',
  icon: '',
  iconActive: '',
  path: '/pages/agent/index',
  pane: false,
  raised: true          // 凸出栏沿的中央圆章
}

// 家属端中间那颗（与 AGENT 同一位置、同一形态，动作换回拨号）
const FAMILY_CALL = {
  key: 'sos',
  label: '呼叫',
  icon: '/images/tab/phone.png',
  iconActive: '/images/tab/phone_z.png',
  path: '/pages/emergency/index',
  pane: false,
  raised: true
}

const TABS = [
  { key: 'home', label: '首页', icon: '/images/tab/home.png', iconActive: '/images/tab/home_z.png', path: '/pages/index/index', pane: true },
  { key: 'orders', label: '订单', icon: '/images/tab/order.png', iconActive: '/images/tab/order_z.png', path: '/pages/orders/index', pane: true },
  AGENT,
  { key: 'health', label: '健康', icon: '/images/tab/healthy.png', iconActive: '/images/tab/healthy_z.png', path: '/pages/health/index', pane: true },
  { key: 'profile', label: '我的', icon: '/images/tab/people.png', iconActive: '/images/tab/people_z.png', path: '/pages/profile/index', pane: true }
]

/** 参与容器页 swiper 的 pane（按 TABS 顺序过滤出来，下标即 swiper 的 current） */
const PANES = TABS.filter((t) => t.pane)

// 容器页（swiper 跟手切页）；tab 参数形如 ?tab=orders
const CONTAINER = '/pages/main/index'

const SWIPE_MIN = 60      // 触发切页的最小水平位移(px)
const AXIS_LOCK = 12      // 判定手势主轴的最小位移(px)

/** tab key 在 TABS 中的下标；未找到返回 -1 */
function indexOfKey(key) {
  for (let i = 0; i < TABS.length; i++) {
    if (TABS[i].key === key) return i
  }
  return -1
}

/** 取 tab 配置；未找到返回 null */
function itemOfKey(key) {
  const i = indexOfKey(key)
  return i < 0 ? null : TABS[i]
}

/** tab key 在 PANES（swiper 页）中的下标；不是 pane 或不存在返回 -1 */
function paneIndexOfKey(key) {
  for (let i = 0; i < PANES.length; i++) {
    if (PANES[i].key === key) return i
  }
  return -1
}

/** 当前登录账号是否为家属（role 2） */
function isFamily() {
  try {
    const u = wx.getStorageSync('userInfo') || {}
    return Number(u.role) === 2
  } catch (e) {
    return false
  }
}

/** 当前登录账号是否为老人（role 1）—— 智能助手只对他开放 */
function isElderly() {
  try {
    const u = wx.getStorageSync('userInfo') || {}
    return Number(u.role) === 1
  } catch (e) {
    return false
  }
}

/**
 * 底栏入口列表（按角色）。
 * 老人端 = 首页/订单/助手/健康/我的；家属端把中间那颗换成「呼叫」。
 * tab-bar 组件在 attached 里取一次即可（同一会话内角色不会变）。
 */
function tabList() {
  if (!isFamily()) return TABS
  return TABS.map((t) => (t.key === AGENT.key ? Object.assign({}, FAMILY_CALL) : t))
}

/** 当前栈顶页面是否就是容器页（容器页实现了 __goTab） */
function currentContainerPage() {
  try {
    if (typeof getCurrentPages !== 'function') return null
    const pages = getCurrentPages()
    const cur = pages && pages[pages.length - 1]
    return cur && typeof cur.__goTab === 'function' ? cur : null
  } catch (e) {
    return null
  }
}

/**
 * 家属端中间按钮：直接拨打社区服务商电话，不进 SOS 页
 * （家属本人不是被照护对象，SOS 上报/紧急联系人那套对他没意义）
 */
function callCommunityDirect() {
  try {
    const u = wx.getStorageSync('userInfo') || {}
    const userId = u.id || u.userId
    wx.showLoading({ title: '获取中', mask: true })
    api.getCommunityProvider(userId).then((res) => {
      wx.hideLoading()
      const d = res && res.data ? res.data : null
      // 与紧急求助页一致：只保留数字与开头的 +，部分机型拨号器不认空格/横线
      const phone = d && d.contactPhone ? String(d.contactPhone).replace(/[^\d+]/g, '') : ''
      if (!phone) {
        wx.showToast({ title: '暂未获取到社区联系电话', icon: 'none' })
        return
      }
      wx.makePhoneCall({
        phoneNumber: phone,
        fail: () => { /* 用户取消拨号 */ }
      })
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '获取社区电话失败', icon: 'none' })
    })
  } catch (e) {
    wx.showToast({ title: '获取社区电话失败', icon: 'none' })
  }
}

/**
 * 切换底部 tab 页。
 * @param {string} key tab key（home/orders/agent/health/profile），另支持 'sos'
 * @param {object} [params] 透传给容器页的参数（如 { elderlyUserId: 5 }）
 * @returns {boolean} 是否发起了本次切换
 */
function go(key, params) {
  // 紧急求助：底栏中间已换成「助手」，SOS 不再占底栏位置。
  //   老人 → 打开紧急求助页（首页左上角「呼叫」图标、操作指南都走这里）
  //   家属 → 直接拨社区服务商电话（与改造前底栏中间那颗的行为一致）
  if (key === 'sos') {
    if (isFamily()) {
      callCommunityDirect()
      return true
    }
    return nav.open('/pages/emergency/index')
  }

  const item = itemOfKey(key)
  if (!item) return false

  // 智能助手（中央凸起圆章）：作为二级页打开，返回后仍停在原 tab
  if (item.key === AGENT.key) {
    if (!isElderly()) {
      wx.showToast({ title: 'AI助手仅对老人账号开放', icon: 'none' })
      return true
    }
    return nav.open(item.path)
  }

  // 已在容器页内：原地切页（swiper 动画），避免整页重建、丢掉其它 tab 的状态
  // —— 底栏也因此不会重新创建（观感上不会「刷新一下」）
  const container = currentContainerPage()
  if (container) {
    container.__goTab(key, params || null)
    return true
  }

  // 不在容器页内（深链直达某个独立 tab 页）：reLaunch 到容器页，按 tab 落位
  const query = ['tab=' + key]
  if (params) {
    Object.keys(params).forEach((k) => {
      const v = params[k]
      if (v !== '' && v !== null && v !== undefined) {
        query.push(k + '=' + encodeURIComponent(v))
      }
    })
  }
  wx.reLaunch({ url: CONTAINER + '?' + query.join('&') })
  return true
}

/** 兼容旧调用名 */
function switchTab(key) {
  return go(key)
}

/** 触摸开始：记录起点与当前页 key（key 由 wxml 的 data-tab 传入） */
function onTabTouchStart(e) {
  const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0])
  if (!t) return
  const ds = (e.currentTarget && e.currentTarget.dataset) || {}
  this._tabSwipe = {
    x: t.clientX,
    y: t.clientY,
    axis: 0,          // 0=未判定 1=竖向(让给滚动) 2=横向
    key: ds.tab || ''
  }
}

/** 触摸移动：只做主轴判定，不拦截、不 setData（避免影响滚动性能） */
function onTabTouchMove(e) {
  const s = this._tabSwipe
  if (!s || s.axis === 1) return
  const t = e.touches && e.touches[0]
  if (!t) return
  const dx = t.clientX - s.x
  const dy = t.clientY - s.y
  if (Math.abs(dy) > AXIS_LOCK && Math.abs(dy) >= Math.abs(dx)) {
    s.axis = 1     // 竖向占优：本次手势交给滚动，后面不再判定
    return
  }
  if (Math.abs(dx) > AXIS_LOCK && Math.abs(dx) > Math.abs(dy)) {
    s.axis = 2     // 横向占优：可能是切页
  }
}

/** 触摸结束：满足条件则切换上一/下一 tab */
function onTabTouchEnd(e) {
  const s = this._tabSwipe
  this._tabSwipe = null
  if (!s || s.axis === 1) return
  const t = e.changedTouches && e.changedTouches[0]
  if (!t) return
  const dx = t.clientX - s.x
  const dy = t.clientY - s.y
  if (Math.abs(dx) < SWIPE_MIN) return          // 位移不够，判为误触
  if (Math.abs(dx) <= Math.abs(dy) * 1.2) return // 不够横向，判为斜着滚
  // 只在 4 个 pane 之间滑动：中央「助手」不占 swiper 页，滑动手势跳过它
  const i = paneIndexOfKey(s.key)
  if (i < 0) return
  const next = dx < 0 ? i + 1 : i - 1           // 左滑(dx<0)=下一页，右滑=上一页
  if (next < 0 || next >= PANES.length) return  // 首尾不回绕
  go(PANES[next].key)
}

/** 触摸被打断（来电/系统手势）：清掉本次手势状态 */
function onTabTouchCancel() {
  this._tabSwipe = null
}

module.exports = {
  TABS,
  PANES,
  CONTAINER,
  go,
  switchTab,
  tabList,
  indexOfKey,
  paneIndexOfKey,
  itemOfKey,
  isFamily,
  isElderly,
  callCommunityDirect,
  onTabTouchStart,
  onTabTouchMove,
  onTabTouchEnd,
  onTabTouchCancel
}
