const nav = require('../../utils/nav.js')

Component({
  options: {
    multipleSlots: true // 在组件定义时的选项中启用多slot支持
  },
  /**
   * 组件的属性列表
   */
  properties: {
    extClass: {
      type: String,
      value: ''
    },
    title: {
      type: String,
      value: ''
    },
    background: {
      type: String,
      value: ''
    },
    color: {
      type: String,
      value: ''
    },
    back: {
      type: Boolean,
      value: true
    },
    loading: {
      type: Boolean,
      value: false
    },
    homeButton: {
      type: Boolean,
      value: false,
    },
    animated: {
      // 显示隐藏的时候opacity动画效果
      type: Boolean,
      value: true
    },
    show: {
      // 显示隐藏导航，隐藏的时候navigation-bar的高度占位还在
      type: Boolean,
      value: true,
      observer: '_showChange'
    },
    // back为true的时候，返回的页面深度
    delta: {
      type: Number,
      value: 1
    },
  },
  /**
   * 组件的初始数据
   */
  data: {
    displayStyle: ''
  },
  lifetimes: {
    attached() {
      // 原 WebView 版 weui 写法是 calc(var(--height) + Npx)，真机 Skyline 上行内样式里的
      // calc+var 组合可能整条解析失败，导致 padding-top 丢失、标题被手机状态栏遮挡。
      // 官方 Skyline 示例（awesome-skyline/app-bar）的做法是算好纯像素再写行内样式，这里对齐。
      let rect = null
      try { rect = wx.getMenuButtonBoundingClientRect() } catch (e) { rect = null }
      let platform = ''
      try {
        platform = ((typeof wx.getDeviceInfo === 'function' && wx.getDeviceInfo()) || wx.getSystemInfoSync()).platform || ''
      } catch (e) { platform = '' }
      const isAndroid = platform === 'android'
      let windowWidth = 375
      let statusBarHeight = 0
      try {
        const win = (typeof wx.getWindowInfo === 'function' && wx.getWindowInfo()) || wx.getSystemInfoSync()
        windowWidth = win.windowWidth || 375
        statusBarHeight = win.statusBarHeight != null
          ? win.statusBarHeight
          : ((win.safeArea && win.safeArea.top) || 0)
      } catch (e) { statusBarHeight = 0 }
      const navHeight = isAndroid ? 48 : 44
      this.setData({
        ios: !isAndroid,
        innerPaddingRight: rect ? `padding-right: ${windowWidth - rect.left}px;` : '',
        leftWidth: rect ? `width: ${windowWidth - rect.left}px;` : '',
        // 纯像素：总高 = 导航内容高 + 状态栏高（类样式 box-sizing: border-box），
        // padding-top 把标题内容压到状态栏之下
        safeAreaTop: `height: ${navHeight + statusBarHeight}px; padding-top: ${statusBarHeight}px;`
      })
    },
  },
  /**
   * 组件的方法列表
   */
  methods: {
    _showChange(show) {
      const animated = this.data.animated
      let displayStyle = ''
      if (animated) {
        displayStyle = `opacity: ${show ? '1' : '0'
          };transition:opacity 0.5s;`
      } else {
        displayStyle = `display: ${show ? '' : 'none'}`
      }
      this.setData({
        displayStyle
      })
    },
    back() {
      const data = this.data
      const delta = data.delta || 1
      // 栈里没有上一页时回首页，避免 wx.navigateBack 直接把小程序退掉（见 utils/nav.js）
      nav.back(delta)
      this.triggerEvent('back', { delta }, {})
    }
  },
})
