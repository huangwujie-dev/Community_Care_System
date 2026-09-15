// 家属关怀页逻辑
const api = require('../../utils/api.js')

Page({
  data: {
    elderlyList: [],
    loading: false
  },

  onLoad() {
    this.loadFamilyBinds()
  },

  onShow() {
    // 返回页面时刷新数据
    if (this.data.elderlyList.length > 0) {
      this.loadFamilyBinds()
    }
  },

  /* 加载家属绑定列表 */
  loadFamilyBinds() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = userInfo.id || userInfo.userId
    if (!userId) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }
    this.setData({ loading: true })
    api.getFamilyBinds(userId).then(res => {
      const list = (res.data || res || [])
      // 为每位老人加载健康摘要和最近工单
      const elderlyList = list.map(item => ({
        id: String(item.elderlyUserId || item.id),
        name: item.elderlyName || item.realName || '老人',
        age: item.age || '',
        gender: item.gender || '',
        status: '正常',
        summary: {
          bloodPressure: '--',
          bloodSugar: '--',
          heartRate: '--',
          updateTime: '--'
        },
        recentOrders: []
      }))
      this.setData({ elderlyList, loading: false }, () => {
        elderlyList.forEach((_, index) => {
          this.loadElderlyHealth(index)
          this.loadElderlyOrders(index)
        })
      })
    }).catch(() => {
      this.setData({ loading: false })
      wx.showToast({ title: '加载绑定信息失败', icon: 'none' })
    })
  },

  /* 加载老人健康摘要 */
  loadElderlyHealth(index) {
    const elderly = this.data.elderlyList[index]
    if (!elderly || !elderly.id) return
    api.getHealthRecords(elderly.id).then(res => {
      const records = (res.data || res || [])
      if (records.length === 0) return
      // 取最新一条作为摘要
      const latest = records[0]
      this.setData({
        [`elderlyList[${index}].summary`]: {
          bloodPressure: latest.systolicPressure ? (latest.systolicPressure + '/' + latest.diastolicPressure) : '--',
          bloodSugar: latest.bloodSugar != null ? String(latest.bloodSugar) : '--',
          heartRate: latest.heartRate != null ? String(latest.heartRate) : '--',
          updateTime: latest.recordTime || latest.createTime || '--'
        }
      })
    }).catch(() => {
      // 健康数据加载失败不影响其他展示
    })
  },

  /* 加载老人最近工单 */
  loadElderlyOrders(index) {
    const elderly = this.data.elderlyList[index]
    if (!elderly || !elderly.id) return
    api.getOrdersByElderly(elderly.id).then(res => {
      const orders = (res.data || res || [])
      const recentOrders = orders.slice(0, 3).map(o => ({
        id: String(o.id),
        title: o.serviceName || o.description || '服务工单',
        desc: o.statusLabel || o.status || '',
        time: o.appointmentTime || o.createTime || ''
      }))
      this.setData({ [`elderlyList[${index}].recentOrders`]: recentOrders })
    }).catch(() => {
      // 工单加载失败不影响其他展示
    })
  },

  /* 代叫服务 */
  onProxyOrder(e) {
    const elderlyUserId = e.currentTarget.dataset.id
    wx.navigateTo({
      url: '/pages/services/index?elderlyUserId=' + elderlyUserId
    })
  },

  /* 查看健康数据 */
  onNavigateToHealthData(e) {
    const elderlyUserId = e.currentTarget.dataset.id
    wx.navigateTo({
      url: '/pages/family-health/index?elderlyUserId=' + elderlyUserId
    })
  },

  /* 查看工单详情 */
  onOrderDetail(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    wx.navigateTo({
      url: '/pages/order-detail/index?id=' + id
    })
  },

  goBack() {
    wx.navigateBack()
  }
})
