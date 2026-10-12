// utils/tabs.js —— 底部 tab 页配置 + 切换入口 + 左右滑动切页手势
//
// 背景：本项目用自定义 tabBar（navigationStyle: custom）。切页有两种落点：
//   1) 容器页 pages/main/index —— 5 个 tab 以横向 swiper 承载，支持跟手左右滑动
//   2) 独立 tab 页 pages/<name>/index —— 深链直达/二级页跳转时仍可用（不再有滑动）
// 本模块收敛三件事，避免配置散落多处：
//   1) TABS         底部 5 个 tab 的 key / 文案 / 图标 / 路径（tab-bar 组件与手势共用）
//   2) go(key)      统一切页入口：已在容器页内 → 交给容器原地跟手切换（不重建页面）；
//                   否则 reLaunch 到容器页并带上 tab 参数
//   3) onTabTouch*  独立 tab 页上的左右滑动兜底手势（容器内不使用，由 swiper 原生接管）

const TABS = [
  { key: 'home', label: '首页', icon: '🏠', path: '/pages/index/index' },
  { key: 'services', label: '服务', icon: '🛠', path: '/pages/services/index' },
  { key: 'orders', label: '订单', icon: '📋', path: '/pages/orders/index' },
  { key: 'health', label: '健康', icon: '💚', path: '/pages/health/index' },
  { key: 'profile', label: '我的', icon: '👤', path: '/pages/profile/index' }
]

// 容器页（swiper 跟手切页）；tab 参数形如 ?tab=services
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
 * 切换底部 tab 页。
 * @param {string} key tab key（home/services/orders/health/profile）
 * @param {object} [params] 透传给容器页的参数（如 { categoryId: '3' } / { elderlyUserId: 5 }）
 * @returns {boolean} 是否发起了本次切换
 */
function go(key, params) {
  const i = indexOfKey(key)
  if (i < 0) return false

  // 已在容器页内：原地切页（swiper 动画），避免整页重建、丢掉其它 tab 的状态
  const container = currentContainerPage()
  if (container) {
    container.__goTab(key, params || null)
    return true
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
  const i = indexOfKey(s.key)
  if (i < 0) return
  const next = dx < 0 ? i + 1 : i - 1           // 左滑(dx<0)=下一页，右滑=上一页
  if (next < 0 || next >= TABS.length) return   // 首尾不回绕
  go(TABS[next].key)
}

/** 触摸被打断（来电/系统手势）：清掉本次手势状态 */
function onTabTouchCancel() {
  this._tabSwipe = null
}

module.exports = {
  TABS,
  CONTAINER,
  go,
  switchTab,
  indexOfKey,
  onTabTouchStart,
  onTabTouchMove,
  onTabTouchEnd,
  onTabTouchCancel
}
