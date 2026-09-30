// 服务详情页逻辑
const api = require('../../utils/api.js')
const { resolveTargetElderly } = require('../../utils/family.js')

/**
 * 解析服务照片 JSON 字符串为完整 URL 数组
 * images 形如 '["/upload/service/2026/09/x.jpg", ...]'；空/脏数据返回 []
 */
function parsePhotos(imagesJson) {
  if (!imagesJson) return []
  try {
    const arr = JSON.parse(imagesJson)
    if (!Array.isArray(arr)) return []
    return arr.filter(p => typeof p === 'string' && p).map(p => api.resolveFileUrl(p))
  } catch (e) {
    return []
  }
}

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    safeBottom,
    serviceId: '',
    // 服务照片轮播（相对路径已拼成完整 URL；空则回退 emoji 图标）
    photos: [],
    photoIndex: 0,
    serviceDetail: {
      id: '',
      name: '',
      description: '',
      price: '',
      unit: '',
      providerName: '',
      categoryId: '',
      salesCount: 0
    },
    showBooking: false,
    bookingForm: {
      appointmentDate: '',
      appointmentTime: '',
      address: '',
      remark: ''
    },
    today: '',
    // 服务评价（该服务商下所有用户的评价）
    reviews: [],
    reviewCount: 0,
    avgRating: '',
    hasReviews: false,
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

  /* 轮播切换：更新指示点 */
  onPhotoChange(e) {
    this.setData({ photoIndex: e.detail.current })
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
          categoryId: String(item.categoryId || ''),
          // 真实销量：该服务未取消的工单数
          salesCount: item.salesCount != null ? Number(item.salesCount) : 0
        },
        // 服务照片轮播：images 为相对路径 JSON 数组；空则回退 emoji 图标
        photos: parsePhotos(item.images),
        photoIndex: 0
      })
      // 顺带加载评价：按「服务商 + 服务项」查询，只展示当前这项服务的评价
      this.loadReviews(item.providerId, item.itemId)
    }).catch(() => {
      wx.showToast({ title: '加载详情失败', icon: 'none' })
    })
  },

  /* 加载服务评价：按服务商 + 服务项查询，只展示当前这项服务的评价（最新的在前） */
  loadReviews(providerId, itemId) {
    if (!providerId) return
    api.getEvaluationsByProvider(providerId, itemId).then(res => {
      const list = res.data || res || []
      const arr = (Array.isArray(list) ? list : []).map(e => {
        const rating = Number(e.rating) || 0
        return {
          id: String(e.id),
          name: e.fromUserName || '匿名用户',
          // 评价人头像：与该账号头像一致，没有则用默认头像图标
          avatarUrl: api.resolveFileUrl(e.fromUserAvatar) || '/images/default-avatar.png',
          rating,
          stars: '★★★★★'.slice(0, rating) + '☆☆☆☆☆'.slice(0, 5 - rating),
          tagList: String(e.tags || '').split(/[、,，\s]+/).filter(t => t),
          content: e.content || '',
          serviceName: e.serviceName || '',
          time: e.createdAt ? String(e.createdAt).replace('T', ' ').slice(0, 16) : ''
        }
      })
      const sum = arr.reduce((s, x) => s + x.rating, 0)
      this.setData({
        reviews: arr,
        reviewCount: arr.length,
        hasReviews: arr.length > 0,
        avgRating: arr.length ? (Math.round((sum / arr.length) * 10) / 10).toFixed(1) : ''
      })
    }).catch(() => {
      // 评价加载失败不影响详情展示
      this.setData({ reviews: [], reviewCount: 0, hasReviews: false, avgRating: '' })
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
