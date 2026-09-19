const api = require('../../utils/api.js')
const { resolveTargetElderly } = require('../../utils/family.js')

// 后端 status 整数 → 前端状态分组
const STATUS_MAP = {
  0: { group: 'pending', label: '待分配' },
  1: { group: 'pending', label: '待接单' },
  2: { group: 'ongoing', label: '已派单' },
  3: { group: 'ongoing', label: '服务中' },
  4: { group: 'done', label: '待评价' },
  5: { group: 'done', label: '已完成' },
  6: { group: 'cancelled', label: '已取消' }
}

Page({
  data: {
    activeTab: 'all',
    tabs: [
      { label: '全部', value: 'all' },
      { label: '待服务', value: 'pending' },
      { label: '进行中', value: 'ongoing' },
      { label: '已完成', value: 'done' },
      { label: '已取消', value: 'cancelled' }
    ],
    orders: [],
    filteredOrders: [],
    // 订单列表可用高度（px）。Skyline 下竖向 scroll-view 必须有明确高度，
    // 拿不到测量值时留空，由 wxss 的 calc 兜底
    listHeight: 0
  },

  onLoad() {
    this.loadOrders()
  },

  onReady() {
    // 首屏渲染完成后按真实视口校正列表高度（兼容各机型安全区差异）
    this.calcListHeight()
  },

  onShow() {
    this.loadOrders()
  },

  /* 计算订单列表可用高度：视口高度 - 列表顶部偏移 - 底部 tabBar */
  calcListHeight() {
    try {
      if (typeof wx.createSelectorQuery !== 'function') return
      const info = typeof wx.getWindowInfo === 'function'
        ? wx.getWindowInfo()
        : (typeof wx.getSystemInfoSync === 'function' ? wx.getSystemInfoSync() : null)
      if (!info || !info.windowHeight) return
      const windowHeight = info.windowHeight
      const windowWidth = info.windowWidth || 375
      const rpx2px = windowWidth / 750
      const safeBottom = info.safeArea ? Math.max(0, (info.screenHeight || 0) - info.safeArea.bottom) : 0
      // 底部 tabBar：内容约 140rpx + 底部安全区（见 components/tab-bar/tab-bar.wxss）
      const tabBarHeight = 140 * rpx2px + safeBottom
      wx.createSelectorQuery()
        .select('.order-list')
        .boundingClientRect(rect => {
          if (!rect || !rect.top) return
          const height = Math.round(windowHeight - rect.top - tabBarHeight)
          // 只在结果合理时采用，异常值继续沿用 wxss 兜底高度
          if (height > 200 && height < windowHeight) {
            this.setData({ listHeight: height })
          }
        })
        .exec()
    } catch (e) {
      // 忽略：wxss 里的 calc 高度已是可用兜底
    }
  },

  loadOrders() {
    // 老人查自己的订单；家属查绑定老人的订单
    resolveTargetElderly().then((t) => {
      const userId = t ? t.id : (wx.getStorageSync('userInfo') || {}).id
      if (!userId) return
      api.getOrdersByElderly(userId).then(res => {
        const list = (res.data || res || []).map(item => {
          const sm = STATUS_MAP[item.status] || { group: 'pending', label: '未知' }
          return {
            id: String(item.id),
            serviceName: item.serviceName || '服务',
            status: sm.group,
            statusLabel: sm.label,
            appointmentTime: (item.appointmentDate || '') + (item.appointmentTime ? ' ' + item.appointmentTime : ''),
            address: item.address || '',
            amount: item.amount != null ? item.amount : '-',
            createTime: item.createTime ? String(item.createTime).replace('T', ' ').slice(0, 16) : ''
          }
        })
        const sorted = list.slice().sort((a, b) => {
          // 按下单时间倒序（最新的在最上面）；时间缺失时按 id 兜底
          if (a.createTime && b.createTime) return b.createTime.localeCompare(a.createTime)
          if (a.createTime) return -1
          if (b.createTime) return 1
          return Number(b.id) - Number(a.id)
        })
        this.setData({ orders: sorted }, () => this.filterOrders())
      }).catch(() => {
        this.setData({ orders: [] }, () => this.filterOrders())
      })
    })
  },

  switchTab(e) {
    const value = e.currentTarget.dataset.value
    this.setData({ activeTab: value }, () => {
      this.filterOrders()
    })
  },

  filterOrders() {
    const { activeTab, orders } = this.data
    let filtered = orders
    if (activeTab !== 'all') {
      filtered = orders.filter(item => item.status === activeTab)
    }
    this.setData({ filteredOrders: filtered })
  },

  goBack() {
    wx.navigateBack()
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({
      url: '/pages/order-detail/index?id=' + id
    })
  }
})
