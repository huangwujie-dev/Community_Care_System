const api = require('../../utils/api.js')

// 快捷评价标签（WXML 不支持方法调用，不能在模板里 indexOf 判断选中，改为对象数组用 checked 标记）
const TAGS = ['准时', '态度好', '专业', '耐心', '干净整洁', '服务周到']

Page({
  data: {
    orderId: '',
    serviceName: '',
    provider: '',
    staffName: '',
    rating: 5,
    tags: TAGS.map(t => ({ name: t, checked: false })),
    content: '',
    submitting: false
  },

  onLoad(options) {
    this.providerId = options.providerId || ''
    this.setData({
      orderId: options.orderId || '',
      serviceName: decodeURIComponent(options.serviceName || '服务'),
      provider: decodeURIComponent(options.providerName || ''),
      staffName: decodeURIComponent(options.staffName || '')
    })
    // 兜底：没带服务商 ID 时从订单详情补齐（直接扫码/分享进入的场景）
    if (!this.providerId && this.data.orderId) {
      api.getOrderDetail(this.data.orderId).then(res => {
        const d = res.data || res || {}
        this.providerId = d.providerId || ''
        this.setData({
          serviceName: d.serviceName || this.data.serviceName,
          provider: d.providerName || this.data.provider,
          staffName: d.staffName || this.data.staffName
        })
      }).catch(() => {})
    }
    // 已评价过的订单不允许重复评价（order_id 唯一键）
    api.getEvaluations().then(res => {
      const list = res.data || []
      if (list.some(e => String(e.orderId) === String(this.data.orderId))) {
        this.setData({ submitting: true }) // 复用提交锁，禁用提交按钮
        wx.showToast({ title: '该订单已评价过', icon: 'none' })
      }
    }).catch(() => {})
  },

  goBack() {
    wx.navigateBack()
  },

  /* 点击星级评分 */
  onRate(e) {
    const value = Number(e.currentTarget.dataset.value)
    if (value >= 1 && value <= 5) {
      this.setData({ rating: value })
    }
  },

  /* 快捷标签选择（多选，按索引切换 checked） */
  onToggleTag(e) {
    const idx = Number(e.currentTarget.dataset.index)
    if (isNaN(idx) || !this.data.tags[idx]) return
    this.setData({ ['tags[' + idx + '].checked']: !this.data.tags[idx].checked })
  },

  /* 评价内容输入 */
  onContentInput(e) {
    this.setData({ content: e.detail.value })
  },

  /* 提交评价：写 care_evaluation 并把工单推进到已完成 */
  submitEvaluation() {
    const { orderId, rating, tags, content, submitting } = this.data
    const selectedTags = tags.filter(t => t.checked).map(t => t.name)
    if (!orderId) {
      wx.showToast({ title: '缺少订单信息', icon: 'none' })
      return
    }
    if (!rating) {
      wx.showToast({ title: '请先评分', icon: 'none' })
      return
    }
    if (submitting) return
    if (!this.providerId) {
      wx.showToast({ title: '缺少服务商信息，无法评价', icon: 'none' })
      return
    }
    this.setData({ submitting: true })

    const userInfo = wx.getStorageSync('userInfo') || {}
    wx.showLoading({ title: '提交中...' })
    api.createEvaluation({
      orderId: Number(orderId),
      fromUserId: userInfo.id,
      toProviderId: this.providerId ? Number(this.providerId) : null,
      rating: rating,
      content: content || '',
      tags: selectedTags.join('、'),
      isComplaint: 0
    }).then(res => {
      if (res.code === 200 || res.code === 0 || res.success) {
        // 评价完成后工单从「待评价」推进为「已完成」
        return api.updateOrder({ id: Number(orderId), status: 5 })
      }
      throw new Error(res.message || '提交失败')
    }).then(() => {
      wx.hideLoading()
      wx.showToast({ title: '评价成功', icon: 'success' })
      setTimeout(() => wx.navigateBack(), 1200)
    }).catch(() => {
      wx.hideLoading()
      this.setData({ submitting: false })
      wx.showToast({ title: '提交失败，请重试', icon: 'none' })
    })
  }
})
