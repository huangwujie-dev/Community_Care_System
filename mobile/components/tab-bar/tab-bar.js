Component({
  properties: {
    current: {
      type: String,
      value: 'home'
    }
  },
  data: {
    tabs: [
      { key: 'home', label: '首页', icon: '🏠', path: '/pages/index/index' },
      { key: 'services', label: '服务', icon: '🛠', path: '/pages/services/index' },
      { key: 'orders', label: '订单', icon: '📋', path: '/pages/orders/index' },
      { key: 'health', label: '健康', icon: '💚', path: '/pages/health/index' },
      { key: 'profile', label: '我的', icon: '👤', path: '/pages/profile/index' }
    ]
  },
  methods: {
    onSwitch(e) {
      const key = e.currentTarget.dataset.key
      const path = e.currentTarget.dataset.path
      if (key === this.data.current) {
        return
      }
      wx.reLaunch({
        url: path
      })
    }
  }
})