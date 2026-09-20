const nav = require('../../utils/nav.js')

Page({
  data: {
    // 账号头像（登录时后端返回）；没有则用默认头像图标
    avatarUrl: '/images/default-avatar.png',
    userInfo: {
      name: '',
      phone: ''
    },
    // 家属账号(role 2)：不显示「我的紧急联系人」（该功能是老人 SOS 专用配置）
    isFamily: false
  },

  onLoad() {
    // 从本地存储读取登录用户信息
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo) {
      this.setData({
        avatarUrl: userInfo.avatar || '/images/default-avatar.png',
        userInfo: {
          name: userInfo.realName || '用户',
          phone: userInfo.phone || ''
        }
      })
    }
    // 首帧即确定角色，避免菜单项先显示再被隐藏
    this.applyRole(userInfo)
  },

  // 返回本页即解锁导航，保证「返回后立刻点另一个菜单项」一定有效
  onShow() {
    nav.reset()
    this.applyRole(wx.getStorageSync('userInfo'))
  },

  /** 家属账号不显示「我的紧急联系人」 */
  applyRole(userInfo) {
    const isFamily = !!userInfo && Number(userInfo.role) === 2
    if (isFamily !== this.data.isFamily) {
      this.setData({ isFamily })
    }
  },

  goBack() {
    wx.navigateBack();
  },

  onNavigateToOrders() {
    nav.open('/pages/orders/index')
  },

  onNavigateToHealth() {
    nav.open('/pages/health/index')
  },

  onNavigateToFamily() {
    nav.open('/pages/family-bind/index')
  },

  onNavigateToEmergency() {
    nav.open('/pages/emergency-contacts/index')
  },

  onNavigateToSettings() {
    nav.open('/pages/settings/index')
  },

  onLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 清除登录状态
          wx.clearStorageSync()
          wx.reLaunch({
            url: '/pages/login/index'
          })
        }
      }
    })
  }
})