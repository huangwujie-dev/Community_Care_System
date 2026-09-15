// 服务详情页逻辑
const api = require('../../utils/api.js')

Page({
  data: {
    serviceId: '',
    serviceDetail: {
      id: '',
      name: '',
      description: '',
      price: '',
      unit: '',
      providerName: '',
      categoryId: ''
    },
    showBooking: false,
    bookingForm: {
      appointmentDate: '',
      appointmentTime: '',
      address: '',
      remark: ''
    },
    today: ''
  },

  onLoad(options) {
    const { id, elderlyUserId } = options
    this.serviceId = id || ''
    this.elderlyUserId = elderlyUserId || ''
    const now = new Date()
    const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')
    this.setData({ today })
    this.loadServiceDetail(id)
  },

  /* 加载服务详情 */
  loadServiceDetail(id) {
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }
    api.getServiceDetail(id).then(res => {
      const item = res.data || res || {}
      const unit = item.unit || '次'
      this.setData({
        serviceDetail: {
          id: String(item.id || ''),
          name: item.name || '服务详情',
          description: item.description || '暂无服务信息',
          price: item.price != null ? ('¥' + item.price + '/' + unit) : '面议',
          unit,
          providerName: item.providerName || item.provider || '',
          categoryId: String(item.categoryId || '')
        }
      })
    }).catch(() => {
      wx.showToast({ title: '加载详情失败', icon: 'none' })
    })
  },

  /* 返回上一页 */
  goBack() {
    wx.navigateBack()
  },

  /* 打开预约表单 */
  openBooking() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const community = userInfo.communityName || ''
    const address = community ? (community + ' ') : ''
    this.setData({
      showBooking: true,
      'bookingForm.address': address
    })
  },

  /* 关闭预约表单 */
  closeBooking() {
    this.setData({ showBooking: false })
  },

  /* 预约日期 */
  onDateChange(e) {
    this.setData({ 'bookingForm.appointmentDate': e.detail.value })
  },

  /* 预约时间 */
  onTimeChange(e) {
    this.setData({ 'bookingForm.appointmentTime': e.detail.value })
  },

  /* 地址输入 */
  onAddressInput(e) {
    this.setData({ 'bookingForm.address': e.detail.value })
  },

  /* 备注输入 */
  onRemarkInput(e) {
    this.setData({ 'bookingForm.remark': e.detail.value })
  },

  /* 提交预约 */
  submitBooking() {
    const { appointmentDate, appointmentTime, address, remark } = this.data.bookingForm
    if (!appointmentDate) {
      wx.showToast({ title: '请选择预约日期', icon: 'none' })
      return
    }
    if (!appointmentTime) {
      wx.showToast({ title: '请选择预约时间', icon: 'none' })
      return
    }
    if (!address.trim()) {
      wx.showToast({ title: '请输入服务地址', icon: 'none' })
      return
    }

    const userInfo = wx.getStorageSync('userInfo') || {}
    const orderData = {
      serviceId: this.serviceId,
      elderlyUserId: this.elderlyUserId || userInfo.id || userInfo.userId,
      appointmentTime: appointmentDate + ' ' + appointmentTime,
      address: address,
      remark: remark
    }

    wx.showLoading({ title: '提交中...' })
    api.createOrder(orderData).then(res => {
      wx.hideLoading()
      if (res.code === 200 || res.code === 0 || res.success) {
        this.setData({ showBooking: false })
        wx.showToast({ title: '预约成功', icon: 'success' })
        setTimeout(() => {
          wx.redirectTo({ url: '/pages/orders/index' })
        }, 1200)
      } else {
        wx.showToast({ title: res.message || '预约失败', icon: 'none' })
      }
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '预约失败，请重试', icon: 'none' })
    })
  }
})
