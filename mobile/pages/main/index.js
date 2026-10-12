// pages/main/index.js —— 主容器页：5 个底部 tab 由一个横向 swiper 承载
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

const { TABS, indexOfKey } = require('../../utils/tabs.js')
const nav = require('../../utils/nav.js')

// swiper 相邻页切换/松手回弹的动画时长(ms)
const DURATION = 260
// 跨多页跳转使用的「瞬时」时长(ms)，配合 withAnimation=false 双保险
const JUMP_DURATION = 1
//
// 为什么跨页要单独处理：
//   swiper 承载了 5 个 tab，改 current 时**会从当前页一路滑过中间所有页**——从「首页」
//   点「我的」会先扫过 服务/订单/健康，用户看到的就是「闪到服务页」。
//
// 关掉这段过渡的可靠开关是 Skyline 特有的属性（官方文档「Skyline 特有属性」）：
//   scroll-with-animation  boolean  默认 true   「改变 current 时使用动画过渡」(2.29.0+)
//   https://developers.weixin.qq.com/miniprogram/dev/component/swiper.html
// 为什么不能只靠 duration：Skyline 下 duration 只对「JS 改 current」生效、手势滑动恒用默认
// 值，且社区实测 duration=0 会让 swiper 切不过去（故取 1）。所以以 withAnimation 为主开关。

// pane 的组件 id（下标与 TABS 一致），供 selectComponent 精确驱动生命周期
const PANE_IDS = ['pane-home', 'pane-services', 'pane-orders', 'pane-health', 'pane-profile']

/** 当前页 + 左右相邻页标记为已挂载：拖动时相邻页已经有内容，不会滑出一片空白 */
function markMounted(prev, i) {
  const out = (prev || []).slice()
  while (out.length < TABS.length) out.push(false)
  ;[i - 1, i, i + 1].forEach((k) => {
    if (k >= 0 && k < TABS.length) out[k] = true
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
    currentKey: TABS[0].key,
    // 惰性挂载：只挂当前页与相邻页（最多 3 个），避免一次渲染 5 个 tab 的全部内容
    mounted: markMounted([], 0),
    // 透传给「服务」tab 的启动参数（等价页面 onLoad options）
    servicesParams: {}
  },

  onLoad(options) {
    const opts = options || {}
    const params = {}
    if (opts.categoryId) params.categoryId = String(opts.categoryId)
    if (opts.elderlyUserId) params.elderlyUserId = String(opts.elderlyUserId)

    const found = indexOfKey(opts.tab)
    const index = found < 0 ? 0 : found
    this.setData({
      index,
      currentKey: TABS[index].key,
      mounted: markMounted([], index),
      servicesParams: params
    })
  },

  /** 首帧渲染完成后再打开切页动画（首帧必须是无动画的瞬时落位） */
  onReady() {
    this.setData({ duration: DURATION, withAnimation: true })
  },

  /** 返回本页 / 首次进入：通知当前 pane（等价页面 onShow），返回时刷新列表 */
  onShow() {
    this.notifyShow(this.data.index)
  },

  /** 离开容器（push 了二级页）：通知当前 pane（等价页面 onHide），取消待执行刷新 */
  onHide() {
    this.notifyPaneHide(this.data.index)
  },

  onUnload() {
    if (this._durTimer) {
      clearTimeout(this._durTimer)
      this._durTimer = null
    }
  },

  /* ---------------- 切换 ---------------- */

  /** tabBar 点击（tabs.go 在容器内会调用到这里）：原地切页，不重建页面 */
  __goTab(key, params) {
    const i = indexOfKey(key)
    if (i < 0) return
    if (params && i === indexOfKey('services')) {
      this.setData({ servicesParams: params })
    }
    if (!this.switchTo(i)) this.notifyShow(i)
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
        currentKey: TABS[i].key,
        mounted: markMounted(this.data.mounted, i)
      }, () => {
        this.notifyShow(i)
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
      currentKey: TABS[i].key,
      mounted: markMounted(this.data.mounted, i)
    }, () => {
      this.notifyShow(i)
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
  }
})
