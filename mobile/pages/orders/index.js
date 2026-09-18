const api = require('../../utils/api.js')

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
    filteredOrders: []
  },

  onLoad() {
    this.loadOrders()
  },

  onShow() {
    this.loadOrders()
  },

  loadOrders() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = userInfo.id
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
          amount: item.amount != null ? item.amount : '-'
        }
      })
      this.setData({ orders: list }, () => this.filterOrders())
    }).catch(() => {
      this.setData({ orders: [] }, () => this.filterOrders())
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
