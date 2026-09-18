const api = require('../../utils/api.js')

Page({
  data: {
    userInfo: {
      name: '',
      age: '',
      gender: ''
    },
    latestMetrics: {
      bloodPressure: '--/--',
      bloodSugar: '--',
      heartRate: '--'
    },
    healthRecords: []
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    this.setData({
      'userInfo.name': userInfo.realName || userInfo.name || '用户',
      'userInfo.gender': userInfo.gender || ''
    })
    this.loadHealthRecords()
  },

  onShow() {
    this.loadHealthRecords()
  },

  loadHealthRecords() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = userInfo.id
    if (!userId) return
    api.getHealthRecords(userId).then(res => {
      const rawList = res.data || res || []
      const list = rawList.map(item => ({
        id: item.id,
        date: item.recordDate || '',
        metrics: this.buildMetrics(item),
        note: item.notes || ''
      }))
      let latestMetrics = { bloodPressure: '--/--', bloodSugar: '--', heartRate: '--' }
      if (rawList.length > 0) {
        const latest = rawList[0]
        latestMetrics = {
          bloodPressure: latest.bloodPressure || '--/--',
          bloodSugar: latest.bloodSugar != null ? latest.bloodSugar : '--',
          heartRate: latest.heartRate != null ? latest.heartRate : '--'
        }
      }
      this.setData({ healthRecords: list, latestMetrics })
    }).catch(() => {
      this.setData({ healthRecords: [] })
    })
  },

  buildMetrics(item) {
    const parts = []
    if (item.bloodPressure) parts.push('血压 ' + item.bloodPressure)
    if (item.bloodSugar != null) parts.push('血糖 ' + item.bloodSugar)
    if (item.heartRate != null) parts.push('心率 ' + item.heartRate)
    return parts.join(' · ') || '无数据'
  },

  onAddRecord() {
    wx.navigateTo({
      url: '/pages/health-record-add/index'
    })
  },

  goBack() {
    wx.navigateBack()
  }
})
