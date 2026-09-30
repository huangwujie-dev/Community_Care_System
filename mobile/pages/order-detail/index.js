const api = require('../../utils/api.js')
const nav = require('../../utils/nav.js')

const STATUS_MAP = {
  0: { icon: '⏳', label: '待分配', desc: '订单已提交，等待平台分配服务商' },
  1: { icon: '⏳', label: '待接单', desc: '已分配服务商，等待接单' },
  2: { icon: '🙌', label: '已派单', desc: '服务人员已接单，即将为您服务' },
  3: { icon: '🔧', label: '服务中', desc: '服务人员正在为您服务' },
  4: { icon: '⭐', label: '待评价', desc: '服务已完成，请评价' },
  5: { icon: '✅', label: '已完成', desc: '服务已完成，感谢您的使用' },
  6: { icon: '❌', label: '已取消', desc: '该订单已被取消' }
}

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    safeBottom,
    orderDetail: {},
    // 我的评价（订单被评价后展示在页面上方）
    hasReview: false,
    review: null,
    refreshing: false
  },

  onLoad(options) {
    const id = options.id
    if (id) {
      this._orderId = id
      // onLoad 会立刻请求一次，紧跟其后的 onShow 不再重复请求
      this._skipNextShow = true
      this.loadOrderDetail(id)
    }
  },

  // 从评价页返回 / 服务商更新状态后回到本页时刷新，避免状态停在旧值
  onShow() {
    // 返回本页即解锁导航
    nav.reset()
    if (this._skipNextShow) {
      this._skipNextShow = false
      return
    }
    // 等转场结束再刷新，避免 setData 落在转场窗口内吞掉点击
    if (this._orderId) nav.afterTransition(this, () => this.loadOrderDetail(this._orderId))
  },

  // 离开页面时取消待执行的刷新
  onHide() {
    nav.cancelTransition(this)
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
          // 服务人员姓名：以联表出来的真实姓名为准（care_provider_staff.name）
          staffName: item.staffName || '待分配',
          staffPhone: item.staffPhone || '',
          hasStaffPhone: !!item.staffPhone,
          appointmentTime: (item.appointmentDate || '') + (item.appointmentTime ? ' ' + item.appointmentTime : ''),
          address: item.address || '',
          serviceFee: item.amount != null ? item.amount : '-',
          discount: '',
          totalAmount: item.amount != null ? item.amount : '-',
          createTime: item.createTime ? String(item.createTime).replace('T', ' ').slice(0, 16) : ''
        }
      })
      // 顺带拉取该订单的评价（未评价时接口返回 data=null）
      this.loadReview(id)
      if (done) done()
    }).catch(() => {
      wx.showToast({ title: '加载失败', icon: 'none' })
      if (done) done()
    })
  },

  // 加载本单的「我的评价」
  loadReview(orderId) {
    if (!orderId) return
    api.getEvaluationByOrder(orderId).then(res => {
      const e = res && res.data
      if (!e || !e.id) {
        this.setData({ hasReview: false, review: null })
        return
      }
      const rating = Number(e.rating) || 0
      this.setData({
        hasReview: true,
        review: {
          rating,
          stars: '★★★★★'.slice(0, rating) + '☆☆☆☆☆'.slice(0, 5 - rating),
          scoreText: rating + '.0',
          tagList: String(e.tags || '').split(/[、,，\s]+/).filter(t => t),
          content: e.content || '',
          reply: e.reply || '',
          serviceName: e.serviceName || '',
          fromUserName: e.fromUserName || '',
          time: e.createdAt ? String(e.createdAt).replace('T', ' ').slice(0, 16) : ''
        }
      })
    }).catch(() => {
      this.setData({ hasReview: false, review: null })
    })
  },

  goBack() {
    wx.navigateBack()
  },

  // 拨打服务人员电话
  callStaff() {
    const phone = this.data.orderDetail.staffPhone
    if (!phone) {
      wx.showToast({ title: '暂无联系电话', icon: 'none' })
      return
    }
    wx.makePhoneCall({
      phoneNumber: String(phone),
      fail: () => {
        wx.showToast({ title: '拨号已取消', icon: 'none' })
      }
    })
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
    nav.open('/pages/evaluation/index?orderId=' + d.id +
      '&providerId=' + (d.providerId || '') +
      '&serviceName=' + encodeURIComponent(d.serviceName || '服务') +
      '&providerName=' + encodeURIComponent(d.provider || '') +
      '&staffName=' + encodeURIComponent(d.staffName || ''))
  }
})
