// 底部自定义 tabBar：tab 配置与切换统一走 utils/tabs.js（与左右滑动手势共用一份定义）
//
// 点击区域（Skyline 下踩过的坑）：
//   Skyline 里 z-index 只在兄弟节点之间生效、fixed 恒在最顶层，点击能不能切页
//   只取决于「命中的那个节点自己有没有带 data-key」。
//   只把 bindtap 挂在 .tabbar-item 上时，手指落在 item 之外（安全区留白、item 之间的
//   空隙、图标与文字的间隙里部分机型算不到 item 上）就拿不到 key，表现为
//   「只有正对图标才能切换」。
//   所以：item 用 catchtap 读 dataset（精确路径），根节点再用 bindtap 按 x 坐标兜底，
//   整条底栏任何位置都能切页。
const { TABS, switchTab, isFamily } = require('../../utils/tabs.js')

/** 窗口宽度（按 x 判定落在哪个 tab 用；取不到时退回 375） */
function windowWidth() {
  try {
    if (typeof wx.getWindowInfo === 'function') {
      return wx.getWindowInfo().windowWidth
    }
    return wx.getSystemInfoSync().windowWidth
  } catch (e) {
    return 375
  }
}

/** 从 tap 事件里取触点横坐标（viewport 坐标，与 windowWidth 同一坐标系） */
function tapX(e) {
  if (!e) {
    return null
  }
  if (e.detail && typeof e.detail.x === 'number') {
    return e.detail.x
  }
  const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0])
  if (t && typeof t.clientX === 'number') {
    return t.clientX
  }
  return null
}

Component({
  properties: {
    current: {
      type: String,
      value: 'home'
    }
  },
  data: {
    tabs: TABS,
    // 家属端：中间那颗按钮是「电话」，点了直接拨社区号码（不进 SOS 页）
    isFamily: false
  },

  lifetimes: {
    attached() {
      const family = isFamily()
      if (family !== this.data.isFamily) this.setData({ isFamily: family })
    }
  },

  methods: {
    // 命中了某个 tab 项：直接读 dataset
    onSwitch(e) {
      const ds = e && e.currentTarget ? e.currentTarget.dataset : null
      const key = ds ? ds.key : ''
      if (key) {
        this.goTab(key)
        return
      }
      // 个别机型 dataset 取不到 → 走坐标兜底
      this.onBarTap(e)
    },

    // 兜底：整条底栏任意位置点击，按 x 坐标判定落在哪个 tab 上
    onBarTap(e) {
      this.goTab(this.keyAtX(tapX(e)))
    },

    // x 坐标 → tab key（等分，越界收敛到首尾）
    keyAtX(x) {
      const tabs = this.data.tabs || []
      if (!tabs.length || typeof x !== 'number') {
        return ''
      }
      const step = (windowWidth() || 375) / tabs.length
      let i = Math.floor(x / step)
      if (i < 0) {
        i = 0
      }
      if (i > tabs.length - 1) {
        i = tabs.length - 1
      }
      return tabs[i].key
    },

    goTab(key) {
      if (!key || key === this.data.current) {
        return
      }
      switchTab(key)
    }
  }
})
