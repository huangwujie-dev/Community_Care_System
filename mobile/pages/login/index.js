// 登录注册页面
// 真机调试时用电脑局域网 IP，开发者工具用 localhost
const BASE_URL = 'http://192.168.0.2:8080/api'

Page({
  data: {
    isLogin: true,       // true=登录, false=注册
    phone: '',
    code: '',
    realName: '',
    idCard: '',
    role: 1,            // 1=老人 2=家属
    countdown: 0
  },

  onLoad() {
    // 已登录则直接跳首页
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo && userInfo.token) {
      wx.reLaunch({ url: '/pages/index/index' })
    }
  },

  onPhoneInput(e) {
    this.setData({ phone: e.detail.value })
  },

  onCodeInput(e) {
    this.setData({ code: e.detail.value })
  },

  onNameInput(e) {
    this.setData({ realName: e.detail.value })
  },

  onIdCardInput(e) {
    this.setData({ idCard: e.detail.value })
  },

  onSelectRole(e) {
    this.setData({ role: Number(e.currentTarget.dataset.role) })
  },

  switchMode() {
    this.setData({
      isLogin: !this.data.isLogin,
      code: '',
      countdown: 0
    })
  },

  // 发送验证码
  onSendCode() {
    const { phone, countdown } = this.data
    if (countdown > 0) return
    if (!phone || phone.length !== 11) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }

    wx.request({
      url: `${BASE_URL}/user/send-code?phone=${phone}`,
      method: 'POST',
      success: (res) => {
        if (res.data.code === 200) {
          // 开发环境直接显示验证码（生产环境不应返回）
          const code = res.data.data
          wx.showToast({ title: `验证码: ${code}`, icon: 'none', duration: 3000 })
          // 60秒倒计时
          let t = 60
          this.setData({ countdown: t })
          const timer = setInterval(() => {
            t--
            if (t <= 0) {
              clearInterval(timer)
              this.setData({ countdown: 0 })
            } else {
              this.setData({ countdown: t })
            }
          }, 1000)
        } else {
          wx.showToast({ title: res.data.message || '发送失败', icon: 'none' })
        }
      },
      fail: () => {
        wx.showToast({ title: '网络错误', icon: 'none' })
      }
    })
  },

  // 登录
  onLogin() {
    const { phone, code } = this.data
    if (!phone || phone.length !== 11) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }
    if (!code) {
      wx.showToast({ title: '请输入验证码', icon: 'none' })
      return
    }

    wx.request({
      url: `${BASE_URL}/user/mobile-login`,
      method: 'POST',
      data: { phone, code },
      header: { 'Content-Type': 'application/json' },
      success: (res) => {
        if (res.data.code === 200) {
          // 保存登录信息
          wx.setStorageSync('userInfo', res.data.data)
          wx.showToast({ title: '登录成功', icon: 'success' })
          setTimeout(() => {
            wx.reLaunch({ url: '/pages/index/index' })
          }, 1000)
        } else {
          wx.showToast({ title: res.data.message || '登录失败', icon: 'none' })
        }
      },
      fail: () => {
        wx.showToast({ title: '网络错误', icon: 'none' })
      }
    })
  },

  // 注册
  onRegister() {
    const { realName, idCard, role, phone, code } = this.data
    if (!realName) {
      wx.showToast({ title: '请输入姓名', icon: 'none' })
      return
    }
    if (!idCard || idCard.length !== 18) {
      wx.showToast({ title: '请输入正确的身份证号', icon: 'none' })
      return
    }
    if (!phone || phone.length !== 11) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }
    if (!code) {
      wx.showToast({ title: '请输入验证码', icon: 'none' })
      return
    }

    wx.request({
      url: `${BASE_URL}/user/register`,
      method: 'POST',
      data: { realName, idCard, role, phone, code },
      header: { 'Content-Type': 'application/json' },
      success: (res) => {
        if (res.data.code === 200) {
          wx.showToast({ title: '注册成功，请登录', icon: 'success' })
          setTimeout(() => {
            this.setData({ isLogin: true, code: '' })
          }, 1500)
        } else {
          wx.showToast({ title: res.data.message || '注册失败', icon: 'none' })
        }
      },
      fail: () => {
        wx.showToast({ title: '网络错误', icon: 'none' })
      }
    })
  }
})
