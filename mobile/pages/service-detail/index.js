// 服务详情页逻辑
const api = require('../../utils/api.js')
const { resolveTargetElderly } = require('../../utils/family.js')
const tabs = require('../../utils/tabs.js')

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

/**
 * 取当前日期/时间字符串（用于预约弹窗默认值）
 * 返回 { date: 'YYYY-MM-DD', time: 'HH:mm' }
 */
function formatNow() {
  const now = new Date()
  const date = now.getFullYear() + '-' +
    String(now.getMonth() + 1).padStart(2, '0') + '-' +
    String(now.getDate()).padStart(2, '0')
  const time = String(now.getHours()).padStart(2, '0') + ':' +
    String(now.getMinutes()).padStart(2, '0')
  return { date, time }
}

/* 预约弹层动画参数（与 wxss 的 .booking-panel transition 保持一致） */
const BOOK_ANIM_MS = 300    // 进场/离场时长
const BOOK_OPEN_TICK = 30   // 挂载 → 位移到位之间的间隔，保证进场过渡可见
const BOOK_DRAG_CLOSE = 90  // 下拉超过该距离(px)松手即关闭
const BOOK_DRAG_MAX = 280   // 最大跟手位移，避免拖出屏幕太远
const BOOK_OFFSCREEN_GAP = 80 // 关闭态额外下移量，确保完全移出屏幕

/** 可用窗口高度（px）；取不到时按常见机型兜底 */
function screenHeight() {
  try {
    const win = (typeof wx.getWindowInfo === 'function' && wx.getWindowInfo()) || wx.getSystemInfoSync()
    return win.windowHeight || 667
  } catch (e) {
    return 667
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
    // —— 预约弹层动画状态 ——
    bookingMounted: false,   // 面板是否挂载（进场/离场动画期间仍为 true）
    bookingShow: false,      // 已滑入到位（遮罩淡入、面板停在 offset=0）
    bookingDragging: false,  // 手指拖动中（关过渡，位移跟手）
    bookingOffset: 9999,     // 行内 translateY(offset px)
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
    // 智能助手草稿跳转过来时带预填参数：直接展开预约弹层，用户只需核对/微调
    this.prefill = {
      date: options.prefillDate || '',
      time: options.prefillTime || '',
      remark: options.prefillRemark || '',
      auto: options.autoBook === '1'
    }
    this.setData({ today: formatNow().date })
    this.loadServiceDetail(id)
  },

  onReady() {
    this.calcBodyHeight()
  },

  onUnload() {
    this._clearBookingTimer()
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
      // 来自智能助手的预约草稿：详情拿到后自动弹出预约表单（时间/备注已填好）
      const prefill = this.prefill
      if (prefill && prefill.auto) {
        this.prefill = null
        this.openBooking(prefill)
      }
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

  /* 打开预约表单：从底部上滑弹出
     prefill（可选）：{date, time, remark} —— 智能助手草稿跳过来时预填，用户仍可改 */
  openBooking(prefill) {
    // 直接 bindtap 调用时第一个参数是事件对象，这里丢掉，避免误当预填参数
    if (prefill && prefill.type === 'tap') prefill = null
    const userInfo = wx.getStorageSync('userInfo') || {}
    const community = userInfo.communityName || ''
    // 详细地址默认带出「我的地址」里保存的值（本地缓存 → 拼成「小区 + 楼栋门牌」）
    const saved = this.savedDetailAddress()
    const address = [community, saved].filter(Boolean).join(' ')
    // 预约日期/时间默认取"打开弹窗这一刻"的真实日期与时间（防止页面久置跨天后仍是旧值）
    const now = formatNow()
    const date = (prefill && prefill.date && prefill.date >= now.date) ? prefill.date : now.date
    const time = (prefill && prefill.time) || now.time
    this._clearBookingTimer()
    this._bookingTouch = null
    // 先挂在屏幕外，下一拍再位移到 0：进场才是「从下往上滑出」而不是瞬现
    const patch = {
      showBooking: true,
      bookingMounted: true,
      bookingShow: false,
      bookingDragging: false,
      bookingOffset: screenHeight() + BOOK_OFFSCREEN_GAP,
      today: now.date,
      'bookingForm.appointmentDate': date,
      'bookingForm.appointmentTime': time,
      'bookingForm.address': address
    }
    if (prefill && prefill.remark) patch['bookingForm.remark'] = prefill.remark
    this.setData(patch)
    // 缓存里没有详细地址（老账号首次进入）：异步再补一次，不覆盖用户已手输的内容
    if (!saved) this.loadSavedAddress()
    this._bookingTimer = setTimeout(() => {
      this._bookingTimer = null
      this.setData({ bookingShow: true, bookingOffset: 0 })
    }, BOOK_OPEN_TICK)
  },

  /** 已保存的详细地址（同步读缓存：老人读自己，家属读绑定老人） */
  savedDetailAddress() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    if (Number(userInfo.role) === 2) {
      const t = wx.getStorageSync('targetElderly') || {}
      return t.address || ''
    }
    return userInfo.address || ''
  },

  /** 缓存没有详细地址时，接口兜底补一次 */
  loadSavedAddress() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const apply = (addr) => {
      if (!addr || !this.data.showBooking) return
      // 用户已经手动改过地址就别覆盖
      if ((this.data.bookingForm.address || '').trim()) return
      const community = userInfo.communityName || ''
      this.setData({ 'bookingForm.address': [community, addr].filter(Boolean).join(' ') })
    }
    const pick = (r) => ((r && r.data) || r || {}).address || ''
    if (Number(userInfo.role) === 2) {
      resolveTargetElderly().then((t) => {
        if (!t || !t.id) return
        api.getUserDetail(t.id).then((r) => apply(pick(r))).catch(() => {})
      }).catch(() => {})
      return
    }
    const uid = userInfo.id || userInfo.userId
    if (!uid) return
    api.getUserDetail(uid).then((r) => apply(pick(r))).catch(() => {})
  },

  /* 关闭预约表单：先滑出屏幕，动画结束再卸载 */
  closeBooking() {
    if (!this.data.bookingMounted) return
    this._clearBookingTimer()
    this._bookingTouch = null
    this.setData({
      showBooking: false,
      bookingShow: false,
      bookingDragging: false,
      bookingOffset: screenHeight() + BOOK_OFFSCREEN_GAP
    })
    this._bookingTimer = setTimeout(() => {
      this._bookingTimer = null
      this.setData({ bookingMounted: false })
    }, BOOK_ANIM_MS)
  },

  _clearBookingTimer() {
    if (this._bookingTimer) {
      clearTimeout(this._bookingTimer)
      this._bookingTimer = null
    }
  },

  /* ---------- 下拉关闭手势（顶部短横线 / 头部区域） ---------- */
  onBookingTouchStart(e) {
    const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0])
    if (!t) return
    this._clearBookingTimer()   // 拖动接管，取消未完成的进场/离场定时
    this._bookingTouch = { y: t.clientY, active: false }
  },

  onBookingTouchMove(e) {
    const s = this._bookingTouch
    if (!s) return
    const t = e.touches && e.touches[0]
    if (!t) return
    const dy = t.clientY - s.y
    if (dy <= 0) {
      // 往回推：复位，交还给过渡动画
      if (s.active) {
        s.active = false
        this.setData({ bookingDragging: false, bookingOffset: 0 })
      }
      return
    }
    s.active = true
    this.setData({ bookingDragging: true, bookingOffset: Math.min(dy, BOOK_DRAG_MAX) })
  },

  onBookingTouchEnd() {
    const s = this._bookingTouch
    this._bookingTouch = null
    if (!s || !s.active) {
      if (this.data.bookingDragging) this.setData({ bookingDragging: false, bookingOffset: 0 })
      return
    }
    // 松手：超过阈值关闭，否则弹回原位
    if (this.data.bookingOffset > BOOK_DRAG_CLOSE) this.closeBooking()
    else this.setData({ bookingDragging: false, bookingOffset: 0 })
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
          // 预约地址回写到个人档案：下次预约自动带出（只存详细部分，避免与小区名重复拼接）
          this.syncAddressToProfile(address, userInfo, t)
          this.closeBooking()
          wx.showToast({ title: '预约成功', icon: 'success' })
          setTimeout(() => {
            tabs.go('orders')
          }, 1200)
        } else {
          wx.showToast({ title: res.message || '预约失败', icon: 'none' })
        }
      }).catch(() => {
        wx.hideLoading()
        wx.showToast({ title: '预约失败，请重试', icon: 'none' })
      })
    })
  },

  /**
   * 把本次预约的地址回写到 care_user.address
   * 去掉前缀的小区名，只保留楼栋门牌；失败静默（不影响下单结果）
   */
  syncAddressToProfile(address, userInfo, target) {
    const community = (userInfo && userInfo.communityName) || ''
    let detail = (address || '').trim()
    if (community && detail.indexOf(community) === 0) {
      detail = detail.slice(community.length).trim()
    }
    if (!detail) return
    const isFamily = Number(userInfo && userInfo.role) === 2
    const targetId = isFamily ? (target && target.id) : null
    api.updateAddress(detail, targetId).catch(() => {})
  }
})
