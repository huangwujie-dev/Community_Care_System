const api = require('../../utils/api.js')

const STATUS_MAP = {
  0: { icon: '⏳', label: '待分配', desc: '订单已提交，等待平台分配服务商' },
  1: { icon: '⏳', label: '待接单', desc: '已分配服务商，等待接单' },
  2: { icon: '🙌', label: '已派单', desc: '服务人员已接单，即将为您服务' },
  3: { icon: '🔧', label: '服务中', desc: '服务人员正在为您服务' },
  4: { icon: '⭐', label: '待评价', desc: '服务已完成，请评价' },
  5: { icon: '✅', label: '已完成', desc: '服务已完成，感谢您的使用' },
  6: { icon: '❌', label: '已取消', desc: '该订单已被取消' }
}

Page({
  data: {
    orderDetail: {},
    refreshing: false
  },

  onLoad(options) {
    const id = options.id
    if (id) {
      this._orderId = id
      this.loadOrderDetail(id)
    }
  },

  // 下拉刷新
  onRefresh() {
    if (!this._orderId) return
    this.setData({ refreshing: true })
    this.loadOrderDetail(this._orderId, () => this.setData({ refreshing: false }))
  },

  loadOrderDetail(id, done) {
    api.getOrderDetail(id).then(res => {
      const item = res.data || res || {}
      const sm = STATUS_MAP[item.status] || STATUS_MAP[0]
      const group = item.status === 6 ? 'cancelled'
        : (item.status >= 4 ? 'done'
          : (item.status >= 2 ? 'ongoing' : 'pending'))
      this.setData({
        orderDetail: {
          id: String(item.id),
          orderNo: item.orderNo || '',
          status: group,
          rawStatus: item.status,
          statusIcon: sm.icon,
          statusLabel: sm.label,
          statusDesc: sm.desc,
          serviceName: item.serviceName || '服务',
          providerId: item.providerId || '',
          provider: item.providerName || '待分配',
          staffId: item.staffId || '',
          staffName: item.staffName || (item.staffId ? ('员工#' + item.staffId) : '待分配'),
          appointmentTime: (item.appointmentDate || '') + (item.appointmentTime ? ' ' + item.appointmentTime : ''),
          address: item.address || '',
          serviceFee: item.amount != null ? item.amount : '-',
          discount: '',
          totalAmount: item.amount != null ? item.amount : '-',
          createTime: item.createTime ? String(item.createTime).replace('T', ' ').slice(0, 16) : ''
        }
      })
      if (done) done()
    }).catch(() => {
      wx.showToast({ title: '加载失败', icon: 'none' })
      if (done) done()
    })
  },

  goBack() {
    wx.navigateBack()
  },

  cancelOrder() {
    const id = this.data.orderDetail.id
    wx.showModal({
      title: '提示',
      content: '确定要取消该订单吗？',
      success: (res) => {
        if (res.confirm) {
          api.cancelOrder(id).then(() => {
            wx.showToast({ title: '订单已取消', icon: 'success' })
            this.loadOrderDetail(id)
          }).catch(() => {
            wx.showToast({ title: '取消失败', icon: 'none' })
          })
        }
      }
    })
  },

  confirmDone() {
    const id = this.data.orderDetail.id
    wx.showModal({
      title: '提示',
      content: '确认服务已完成？',
      success: (res) => {
        if (res.confirm) {
          api.completeOrder(id).then(() => {
            wx.showToast({ title: '已确认完成', icon: 'success' })
            this.loadOrderDetail(id)
          }).catch(() => {
            wx.showToast({ title: '操作失败', icon: 'none' })
          })
        }
      }
    })
  },

  goReview() {
    const d = this.data.orderDetail
    // 跳转评价页，带上下单所需信息（中文参数 encodeURIComponent）
    wx.navigateTo({
      url: '/pages/evaluation/index?orderId=' + d.id +
        '&providerId=' + (d.providerId || '') +
        '&serviceName=' + encodeURIComponent(d.serviceName || '服务') +
        '&providerName=' + encodeURIComponent(d.provider || '') +
        '&staffName=' + encodeURIComponent(d.staffName || '')
    })
  }
})
