// utils/tabs.js —— 底部 tab 页配置 + 切换入口 + 左右滑动切页手势
//
// 背景：本项目用自定义 tabBar（navigationStyle: custom）。切页有两种落点：
//   1) 容器页 pages/main/index —— 4 个 pane tab 以横向 swiper 承载，支持跟手左右滑动
//   2) 独立 tab 页 pages/<name>/index —— 深链直达/二级页跳转时仍可用（不再有滑动）
// 本模块收敛三件事，避免配置散落多处：
//   1) TABS         底部 5 个入口的 key / 文案 / 图标 / 路径（tab-bar 组件与手势共用）
//   2) go(key)      统一切页入口：已在容器页内 → 交给容器原地跟手切换（不重建页面）；
//                   否则 reLaunch 到容器页并带上 tab 参数
//   3) onTabTouch*  独立 tab 页上的左右滑动兜底手势（容器内不使用，由 swiper 原生接管）

const nav = require('./nav.js')
const api = require('./api.js')

// 两类入口（用 item.pane 区分）：
//   · pane: true  —— 是容器页 swiper 的一个 pane，参与跟手左右滑动（首页/订单/健康/我的）
//   · pane: false —— 只是底栏上的一个快捷入口（SOS）：外观与其它 tab 完全一致（图标 + 文字，
//     用 phone.png），但视觉位置仍在底栏中间；它不占 swiper 页、不参与左右滑动
//
//   SOS 的落点分两种情况（go() 里判断）：
//     · 已在容器页内 → 由容器原地展开「覆盖层」（底栏不重建，不会闪一下）
//     · 不在容器页内（深链直达某个独立 tab 页）→ 才 push 独立页 pages/emergency/index
//   家属端例外：点它不展开任何页，直接拨打社区电话（见 callCommunityDirect）


const TABS = [
  { key: 'home', label: '首页', icon: '/images/tab/home.png', iconActive: '/images/tab/home_z.png', path: '/pages/index/index', pane: true },
  { key: 'orders', label: '订单', icon: '/images/tab/order.png', iconActive: '/images/tab/order_z.png', path: '/pages/orders/index', pane: true },
  { key: 'sos', label: '呼叫', icon: '/images/tab/phone.png', iconActive: '/images/tab/phone_z.png', path: '/pages/emergency/index', pane: false },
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

/** 当前登录账号是否为家属（role 2） */
function isFamily() {
  try {
    const u = wx.getStorageSync('userInfo') || {}
    return Number(u.role) === 2
  } catch (e) {
    return false
  }
}

/**
 * 家属端底栏中间按钮：直接拨打社区服务商电话，不进 SOS 页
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
 * @param {string} key tab key（home/orders/sos/health/profile）
 * @param {object} [params] 透传给容器页的参数（如 { elderlyUserId: 5 }）
 * @returns {boolean} 是否发起了本次切换
 */
function go(key, params) {
  const item = itemOfKey(key)
  if (!item) return false

  // 家属端的中间按钮：改成电话图标，点了直接拨号，不进紧急求助页
  if (key === 'sos' && isFamily()) {
    callCommunityDirect()
    return true
  }

  // 已在容器页内：原地切页（swiper 动画）/ 展开覆盖层（SOS），
  // 避免整页重建、丢掉其它 tab 的状态 —— 底栏也因此不会重新创建（观感上不会「刷新一下」）
  const container = currentContainerPage()
  if (container) {
    container.__goTab(key, params || null)
    return true
  }

  // 不在容器页内：非 pane 的入口（SOS）作为独立页面打开；pane 则回容器页
  if (!item.pane) {
    return nav.open(item.path)
  }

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
  // 只在 swiper pane 之间滑动：底栏中间那颗 SOS 不是 pane，滑动时不参与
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
  indexOfKey,
  paneIndexOfKey,
  itemOfKey,
  isFamily,
  callCommunityDirect,
  onTabTouchStart,
  onTabTouchMove,
  onTabTouchEnd,
  onTabTouchCancel
}
