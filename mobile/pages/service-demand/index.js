// 发布服务需求页逻辑
const api = require('../../utils/api.js')
const tabs = require('../../utils/tabs.js')

// 兜底分类名：分类表里没有它时前端补一项，并作为默认选中项
const OTHER_NAME = '其他'

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    safeBottom,
    categories: [],
    categoryNames: [],
    categoryIndex: 0,
    today: '',
    form: {
      categoryId: '',
      description: '',
      appointmentDate: '',
      appointmentTime: '',
      address: '',
      remark: ''
    }
  },

  onLoad(options) {
    this.elderlyUserId = options.elderlyUserId || ''
    const now = new Date()
    const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')
    const nowTime = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
    // 预约日期/时间默认取当前（进入页面即可直接提交，无需先选）
    this.setData({
      today,
      'form.appointmentDate': today,
      'form.appointmentTime': nowTime
    })

    // 预填社区地址
    const userInfo = wx.getStorageSync('userInfo') || {}
    if (userInfo.communityName) {
      this.setData({ 'form.address': userInfo.communityName + ' ' })
    }

    this.loadCategories()
  },

  /* 加载服务分类 */
  loadCategories() {
    api.getServiceCategories().then(res => {
      const list = (res.data || res || [])
      const categories = list.map(c => ({ id: String(c.id), name: c.name }))
      // 分类表里没有「其他」时，在末尾补一个兜底项：需求可能不属于任何已有分类。
      // 它是纯前端项（id 为空），提交时不会带上，避免后端拿到无效分类 ID。
      if (!categories.some(c => c.name === OTHER_NAME)) {
        categories.push({ id: '', name: OTHER_NAME })
      }
      const categoryNames = categories.map(c => c.name)
      // 默认选中「其他」（找不到则回落到第一项）
      let defaultIndex = -1
      for (let i = 0; i < categories.length; i++) {
        if (categories[i].name === OTHER_NAME) {
          defaultIndex = i
          break
        }
      }
      if (defaultIndex < 0) defaultIndex = 0
      this.setData({
        categories,
        categoryNames,
        categoryIndex: defaultIndex,
        'form.categoryId': categories.length > 0 ? categories[defaultIndex].id : ''
      })
    }).catch(() => {
      // 接口未就绪时分类为空：至少保留「其他」，保证分类框不是空白
      this.setData({
        categories: [{ id: '', name: OTHER_NAME }],
        categoryNames: [OTHER_NAME],
        categoryIndex: 0,
        'form.categoryId': ''
      })
    })
  },

  /* 选择分类 */
  onCategoryChange(e) {
    const index = e.detail.value
    const category = this.data.categories[index]
    this.setData({
      categoryIndex: index,
      'form.categoryId': category ? category.id : ''
    })
  },

  onDescInput(e) {
    this.setData({ 'form.description': e.detail.value })
  },

  onDateChange(e) {
    this.setData({ 'form.appointmentDate': e.detail.value })
  },

  onTimeChange(e) {
    this.setData({ 'form.appointmentTime': e.detail.value })
  },

  onAddressInput(e) {
    this.setData({ 'form.address': e.detail.value })
  },

  onRemarkInput(e) {
    this.setData({ 'form.remark': e.detail.value })
  },

  /* 提交需求 */
  onSubmit() {
    const { description, appointmentDate, appointmentTime, address, remark } = this.data.form
    if (!description.trim()) {
      wx.showToast({ title: '请填写服务描述', icon: 'none' })
      return
    }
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
      elderlyUserId: this.elderlyUserId || userInfo.id || userInfo.userId,
      appointmentDate: appointmentDate,
      appointmentTime: appointmentTime,
      address: address,
      remark: remark || description
    }

    wx.showLoading({ title: '提交中...' })
    api.createOrder(orderData).then(res => {
      wx.hideLoading()
      if (res.code === 200 || res.code === 0 || res.success) {
        wx.showToast({ title: '发布成功', icon: 'success' })
        setTimeout(() => {
          tabs.go('orders')
        }, 1200)
      } else {
        wx.showToast({ title: res.message || '提交失败', icon: 'none' })
      }
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '提交失败，请重试', icon: 'none' })
    })
  }
})
