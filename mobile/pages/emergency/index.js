const api = require('../../utils/api.js')

Page({
  data: {
    emergencyContacts: [],
    triggered: false,
    reporting: false,
    location: null,
    reportError: false
  },

  onLoad() {
    // 进入紧急求助页即触发 SOS 上报
    this.loadEmergencyContacts()
    this.triggerSOS()
  },

  /* 加载紧急联系人（从家属绑定获取） */
  loadEmergencyContacts() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = userInfo.id || userInfo.userId
    if (!userId) return
    api.getFamilyBinds(userId).then(res => {
      const list = (res.data || res || [])
      const contacts = list.map(item => ({
        id: item.id,
        name: item.elderlyName || item.realName || item.familyName || '联系人',
        phone: item.phone || '',
        relation: item.relation || '家属'
      })).filter(c => c.phone)
      this.setData({ emergencyContacts: contacts })
    }).catch(() => {
      // 加载失败时联系人列表为空
    })
  },

  /* 触发 SOS 上报 */
  triggerSOS() {
    this.setData({ reporting: true })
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

  /* 调用 createEmergency 上报紧急事件 */
  reportEmergency() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const data = {
      userId: userInfo.id || userInfo.userId,
      location: this.data.location ? (this.data.location.latitude + ',' + this.data.location.longitude) : '',
      description: '用户触发一键 SOS 紧急求助'
    }
    api.createEmergency(data).then(res => {
      if (res.code === 200 || res.code === 0 || res.success) {
        this.setData({ reporting: false, triggered: true })
      } else {
        this.setData({ reporting: false, reportError: true })
      }
    }).catch(() => {
      // 上报失败，仍允许拨打电话，标记错误状态
      this.setData({ reporting: false, reportError: true })
    })
  },

  goBack() {
    wx.navigateBack()
  },

  onCall120() {
    wx.makePhoneCall({
      phoneNumber: '120'
    })
  },

  onCallFamily() {
    const contacts = this.data.emergencyContacts
    if (contacts.length > 0) {
      wx.showActionSheet({
        itemList: contacts.map(c => `${c.name} (${c.relation})`),
        success: (res) => {
          const contact = contacts[res.tapIndex]
          wx.makePhoneCall({
            phoneNumber: contact.phone
          })
        }
      })
    } else {
      wx.showToast({ title: '暂无紧急联系人', icon: 'none' })
    }
  },

  onCancel() {
    wx.showModal({
      title: '确认取消',
      content: '确定要取消紧急求助吗？',
      success: (res) => {
        if (res.confirm) {
          wx.navigateBack()
        }
      }
    })
  }
})
