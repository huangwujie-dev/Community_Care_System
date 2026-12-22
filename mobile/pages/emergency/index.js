const api = require('../../utils/api.js')
const nav = require('../../utils/nav.js')

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    safeBottom,
    emergencyContacts: [],
    triggered: false,
    reporting: false,
    notifying: false,
    location: null,
    reportError: false,
    // 社区服务商联系方式（数据库 care_provider）
    communityPhone: '',
    providerText: ''
  },

  onLoad() {
    this.loadEmergencyContacts()
    this.loadCommunityContact()
    // 注意：不在这里上报 SOS —— 容器页会预挂载相邻页（首页时订单已挂载，
    // 在订单页时本页也被挂载），attached 时上报会在用户还没看到这页时就发告警。
    // 真正「进入本页」由 onShow 判定（独立页用法同样会走 onShow）。
  },

  onShow() {
    // 首次真正进入本页才自动上报一次 SOS（之后由页面上的「呼叫社区」按钮手动再次上报）
    if (!this._sosReported) {
      this._sosReported = true
      this.triggerSOS()
    }
    // 返回本页即解锁导航
    nav.reset()
    // 从「我的紧急联系人」页返回后刷新，保证下方列表是最新的；等转场结束再刷新
    if (this._loaded) nav.afterTransition(this, () => this.loadEmergencyContacts())
    this._loaded = true
  },

  // 离开页面时取消待执行的刷新
  onHide() {
    nav.cancelTransition(this)
  },

  /* 加载紧急联系人（来自「我的紧急联系人」页绑定的数据） */
  loadEmergencyContacts() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = userInfo.id || userInfo.userId
    if (!userId) return
    api.getEmergencyContacts(userId).then(res => {
      const list = res.data || res || []
      const contacts = (Array.isArray(list) ? list : []).map(item => ({
        id: String(item.id),
        name: item.name || '紧急联系人',
        avatar: (item.name || '紧').charAt(0),
        phone: item.phone || '',
        relation: item.relation || '亲属'
      })).filter(c => c.phone)
      this.setData({ emergencyContacts: contacts })
    }).catch(() => {
      // 加载失败时联系人列表为空
    })
  },

  /* 加载社区服务商联系方式（「呼叫社区」按钮拨打的号码） */
  loadCommunityContact() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = userInfo.id || userInfo.userId
    api.getCommunityProvider(userId).then(res => {
      const d = res && res.data ? res.data : null
      if (!d || !d.contactPhone) return
      const phone = String(d.contactPhone)
      this.setData({
        communityPhone: phone,
        providerText: '社区服务商：' + (d.orgName || '')
      })
    }).catch(() => {
      // 取不到电话不影响其它功能，点击时再提示
    })
  },

  /* 拨打号码：去掉空格/横线（部分机型拨号器不认），保留数字与开头的 + */
  dialPhone(raw) {
    return String(raw || '').replace(/[^\d+]/g, '')
  },

  /* 跳到手机通话页面拨打社区（服务商）电话 */
  callCommunity() {
    const phone = this.data.communityPhone
    if (!phone) {
      wx.showToast({ title: '暂未获取到社区联系电话', icon: 'none' })
      return
    }
    wx.makePhoneCall({
      phoneNumber: this.dialPhone(phone),
      fail: () => { /* 用户取消拨号 */ }
    })
  },

  /* 触发 SOS 上报（进入页面自动调用一次） */
  triggerSOS() {
    this.setData({ reporting: true, reportError: false })
    // 获取地理位置（可能因权限失败，失败时不影响上报）
    wx.getLocation({
      type: 'gcj02',
      success: (loc) => {
        this.setData({
          location: {
            latitude: loc.latitude,
            longitude: loc.longitude
          }
        })
        this.reportEmergency()
      },
      fail: () => {
        // 定位失败仍上报，不带位置
        this.reportEmergency()
      }
    })
  },

  /* 点击「呼叫社区」：跳到手机拨号页拨打服务商联系电话（号码来自数据库 care_provider.contact_phone），
     同时再上报一次紧急事件（带回最新位置），保证社区端也能收到求助 */
  onNotifyCommunity() {
    if (this.data.reporting || this.data.notifying) return
    this.setData({ notifying: true })
    const finish = () => this.setData({ notifying: false })
    // 先拨号（同步跳系统拨号页）
    this.callCommunity()
    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = userInfo.id || userInfo.userId
    if (!userId) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      finish()
      return
    }
    wx.getLocation({
      type: 'gcj02',
      success: (loc) => {
        const location = { latitude: loc.latitude, longitude: loc.longitude }
        this.setData({ location })
        this.sendEmergency(userId, location.latitude + ',' + location.longitude, finish)
      },
      fail: () => {
        const loc = this.data.location
        this.sendEmergency(userId, loc ? (loc.latitude + ',' + loc.longitude) : '', finish)
      }
    })
  },

  /* 调用 createEmergency 上报紧急事件 */
  reportEmergency() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = userInfo.id || userInfo.userId
    const location = this.data.location
      ? (this.data.location.latitude + ',' + this.data.location.longitude)
      : ''
    this.sendEmergency(userId, location)
  },

  /* 上报请求（userId 为空时不发请求，直接标记失败） */
  sendEmergency(userId, location, done) {
    if (!userId) {
      this.setData({ reporting: false, reportError: true })
      if (done) done()
      return
    }
    const data = {
      userId: userId,
      location: location || '',
      description: '用户触发一键紧急求助'
    }
    api.createEmergency(data).then(res => {
      if (res.code === 200 || res.code === 0 || res.success) {
        this.setData({ reporting: false, triggered: true, reportError: false })
      } else {
        this.setData({ reporting: false, reportError: true })
      }
      if (done) done()
    }).catch(() => {
      // 上报失败，仍允许拨打电话，标记错误状态
      this.setData({ reporting: false, reportError: true })
      if (done) done()
    })
  },

  /* 点击联系人卡片直接拨号 */
  onCallContact(e) {
    const phone = e.currentTarget.dataset.phone
    if (!phone) {
      wx.showToast({ title: '该联系人没有手机号', icon: 'none' })
      return
    }
    wx.makePhoneCall({ phoneNumber: String(phone) })
  },

  /* 去「我的紧急联系人」页添加/管理 */
  onManageContacts() {
    nav.open('/pages/emergency-contacts/index')
  },

  /* 说明：本页不再提供「取消求助」与返回箭头，出口统一是底部常驻 tabBar */
})
