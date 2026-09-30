// 家属健康数据页逻辑
const api = require('../../utils/api.js')

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    safeBottom,
    elderlyUserId: '',
    elderlyName: '',
    currentTab: 'week',
    healthRecords: [],
    loading: false
  },

  onLoad(options) {
    // 优先使用页面参数中的老人 ID，否则取第一个绑定的老人
    let elderlyUserId = options.elderlyUserId || ''
    let elderlyName = options.elderlyName || ''
    if (!elderlyUserId) {
      // 没有指定老人时，从家属绑定列表取第一个
      const userInfo = wx.getStorageSync('userInfo') || {}
      const userId = userInfo.id || userInfo.userId
      if (userId) {
        api.getFamilyBinds(userId).then(res => {
          const list = (res.data || res || [])
          if (list.length > 0) {
            const first = list[0]
            this.setData({
              elderlyUserId: String(first.elderlyUserId || first.id),
              elderlyName: first.elderlyName || first.realName || '老人'
            })
            this.loadHealthRecords()
          } else {
            wx.showToast({ title: '暂未绑定老人', icon: 'none' })
          }
        }).catch(() => {})
      }
    } else {
      this.setData({ elderlyUserId, elderlyName })
      this.loadHealthRecords()
    }
  },

  /* 加载健康记录 */
  loadHealthRecords() {
    const { elderlyUserId, currentTab } = this.data
    if (!elderlyUserId) return
    this.setData({ loading: true })
    api.getHealthRecords(elderlyUserId).then(res => {
      const list = (res.data || res || [])
      // 按时间倒序
      list.sort((a, b) => {
        const ta = new Date(a.recordTime || a.createTime || 0).getTime()
        const tb = new Date(b.recordTime || b.createTime || 0).getTime()
        return tb - ta
      })
      // 根据时段筛选
      const filtered = this.filterByTab(list, currentTab)
      this.setData({ healthRecords: filtered, loading: false })
    }).catch(() => {
      this.setData({ loading: false })
      wx.showToast({ title: '加载健康数据失败', icon: 'none' })
    })
  },

  /* 按时段筛选 */
  filterByTab(list, tab) {
    const now = Date.now()
    let start = 0
    if (tab === 'week') {
      start = now - 7 * 24 * 60 * 60 * 1000
    } else if (tab === 'month') {
      start = now - 30 * 24 * 60 * 60 * 1000
    } else if (tab === 'quarter') {
      start = now - 90 * 24 * 60 * 60 * 1000
    }
    return list.filter(item => {
      const t = new Date(item.recordTime || item.createTime || 0).getTime()
      return t >= start
    })
  },

  onSwitchTab(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({ currentTab: tab })
    this.loadHealthRecords()
  },

  onBack() {
    wx.navigateBack()
  }
})
