const api = require('../../utils/api.js')
const { resolveTargetElderly } = require('../../utils/family.js')
const nav = require('../../utils/nav.js')

Page({
  data: {
    userInfo: {
      name: '',
      age: '',
      gender: ''
    },
    isFamily: false,
    latestMetrics: {
      bloodPressure: '--/--',
      bloodSugar: '--',
      heartRate: '--'
    },
    healthRecords: []
  },

  onLoad() {
    this.loadHealthRecords()
  },

  onShow() {
    // 返回本页即解锁导航
    nav.reset()
    // 等转场结束再刷新，避免 setData 重建列表落在转场窗口内吞掉点击
    nav.afterTransition(this, () => this.loadHealthRecords())
  },

  // 离开页面时取消待执行的刷新
  onHide() {
    nav.cancelTransition(this)
  },

  loadHealthRecords() {
    // 老人看自己的档案；家属看绑定老人的档案（只读，不显示添加按钮）
    resolveTargetElderly().then((t) => {
      const userInfo = wx.getStorageSync('userInfo') || {}
      const isFamily = userInfo.role === 2
      const userId = t ? t.id : userInfo.id
      if (!userId) return
      this.setData({
        isFamily,
        'userInfo.name': (t && t.name) || userInfo.realName || '用户'
      })
      // 用身份证出生年月日计算年龄（第7-14位），第17位奇偶判性别
      api.getUserDetail(userId).then((r) => {
        const u = r.data || r || {}
        const parsed = this.parseIdCard(u.idCard)
        if (parsed.age) this.setData({ 'userInfo.age': parsed.age })
        if (parsed.gender) this.setData({ 'userInfo.gender': parsed.gender })
      }).catch(() => {})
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
    })
  },

  // 从身份证号解析年龄与性别（支持 18 位；出生日期取第 7-14 位 YYYYMMDD）
  parseIdCard(idCard) {
    if (!idCard || String(idCard).length !== 18) return {}
    const s = String(idCard)
    const by = +s.slice(6, 10), bm = +s.slice(10, 12), bd = +s.slice(12, 14)
    if (!by || bm < 1 || bm > 12 || bd < 1 || bd > 31) return {}
    const now = new Date()
    let age = now.getFullYear() - by
    const m = now.getMonth() + 1, d = now.getDate()
    if (m < bm || (m === bm && d < bd)) age -= 1
    if (age < 0 || age > 150) return {}
    const genderDigit = +s.charAt(16)
    return { age: String(age), gender: genderDigit % 2 === 1 ? '男' : '女' }
  },

  buildMetrics(item) {
    const parts = []
    if (item.bloodPressure) parts.push('血压 ' + item.bloodPressure)
    if (item.bloodSugar != null) parts.push('血糖 ' + item.bloodSugar)
    if (item.heartRate != null) parts.push('心率 ' + item.heartRate)
    return parts.join(' · ') || '无数据'
  },

  onAddRecord() {
    nav.open('/pages/health-record-add/index')
  },

  goBack() {
    wx.navigateBack()
  }
})
