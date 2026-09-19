// 服务详情页逻辑
const api = require('../../utils/api.js')
const { resolveTargetElderly } = require('../../utils/family.js')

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
    today: '',
    // 详情滚动区可用高度（px）。Skyline 下竖向 scroll-view 必须有明确高度，
    // 拿不到测量值时留空，由 wxss 的 calc 兜底
    bodyHeight: 0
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

  onReady() {
    this.calcBodyHeight()
  },

  /* 计算详情滚动区可用高度：视口高度 - 滚动区顶部偏移 - 底部预约栏 */
  calcBodyHeight() {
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
      // 底部固定栏：20 + 88 + 20 = 128rpx + 底部安全区（见 .bottom-bar / .btn-book）
      const bottomBarHeight = 136 * rpx2px + safeBottom
      wx.createSelectorQuery()
        .select('.detail-body')
        .boundingClientRect(rect => {
          if (!rect || !rect.top) return
          const height = Math.round(windowHeight - rect.top - bottomBarHeight)
          if (height > 200 && height < windowHeight) {
            this.setData({ bodyHeight: height })
          }
        })
        .exec()
    } catch (e) {
      // 忽略：wxss 里的 calc 高度已是可用兜底
    }
  },

  /* 加载服务详情 */
  loadServiceDetail(id) {
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }
    api.getServiceDetail(id).then(res => {
      const item = res.data || res || {}
      this.providerId = item.providerId
      this.itemId = item.itemId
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

    // 老人为自己预约；家属为绑定的老人预约
    resolveTargetElderly().then((t) => {
      const userInfo = wx.getStorageSync('userInfo') || {}
      const orderData = {
        providerId: this.providerId,
        itemId: this.itemId,
        elderlyUserId: this.elderlyUserId || (t && t.id) || userInfo.id || userInfo.userId,
        appointmentDate: appointmentDate,
        appointmentTime: appointmentTime,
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
    })
  }
})
