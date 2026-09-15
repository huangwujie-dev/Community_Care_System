Page({
  data: {
    userInfo: {
      name: '张爷爷',
      phone: '13812341234'
    }
  },

  onLoad() {
    // 从本地存储读取登录用户信息
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo) {
      this.setData({
        userInfo: {
          name: userInfo.realName || '用户',
          phone: userInfo.phone || ''
        }
      })
    }
  },

  goBack() {
    wx.navigateBack();
  },

  onNavigateToOrders() {
    wx.navigateTo({
      url: '/pages/orders/index'
    })
  },

  onNavigateToHealth() {
    wx.navigateTo({
      url: '/pages/health/index'
    })
  },

  onNavigateToFamily() {
    wx.navigateTo({
      url: '/pages/family/index'
    })
  },

  onNavigateToEmergency() {
    wx.navigateTo({
      url: '/pages/emergency-contacts/index'
    })
  },

  onNavigateToSettings() {
    wx.navigateTo({
      url: '/pages/settings/index'
    })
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