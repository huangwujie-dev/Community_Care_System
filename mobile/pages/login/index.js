// 登录注册页面
// 接口基地址动态取自 utils/api.js（支持自动探测 IP + 登录页底部手动切换）
const api = require('../../utils/api.js')
const family = require('../../utils/family.js')

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    safeBottom,
    mode: 'login',        // login=登录 / register=注册 / reset=重置密码
    loginType: 'code',    // code=验证码登录 / password=密码登录
    phone: '',
    code: '',
    password: '',
    confirmPassword: '',
    realName: '',
    idCard: '',
    role: 1,              // 1=老人 2=家属
    countdown: 0,
    serverIp: ''          // 当前服务器地址（底部入口展示）
  },

  onLoad() {
    // 已登录则直接跳首页
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo && userInfo.token) {
      wx.reLaunch({ url: '/pages/index/index' })
    }
    // 启动时静默自动探测可用服务器地址（电脑 IP 变了也能自动连上）
    this.setData({ serverIp: api.getServerIp() })
    api.autoDetectServer().then((ip) => {
      if (ip) this.setData({ serverIp: ip })
    })
  },

  // 底部「服务器地址」入口：弹窗输入电脑 IPv4，保存并即时探测
  onEditServer() {
    api.promptServerAddress().then((ip) => {
      if (!ip) return
      this.setData({ serverIp: ip })
      wx.showToast({ title: '已连接 ' + ip, icon: 'success' })
    })
  },

  onPhoneInput(e) {
    this.setData({ phone: e.detail.value })
  },

  onCodeInput(e) {
    this.setData({ code: e.detail.value })
  },

  onPasswordInput(e) {
    this.setData({ password: e.detail.value })
  },

  onConfirmInput(e) {
    this.setData({ confirmPassword: e.detail.value })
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

  // 切换登录方式：验证码 / 密码
  onSwitchLoginType(e) {
    this.setData({
      loginType: e.currentTarget.dataset.type,
      code: '',
      password: ''
    })
  },

  // 三个表单（登录/注册/重置）之间切换，保留手机号，清掉其余输入
  switchMode(mode) {
    this.setData({
      mode,
      code: '',
      password: '',
      confirmPassword: ''
    })
  },

  toLogin() {
    this.switchMode('login')
  },

  toRegister() {
    this.switchMode('register')
  },

  toReset() {
    this.switchMode('reset')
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
      url: `${api.getBaseUrl()}/user/send-code?phone=${phone}`,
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

  // 登录：按当前方式走「手机号+验证码」或「手机号+密码」
  onLogin() {
    const { loginType, phone, code, password } = this.data

    if (!phone || phone.length !== 11) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }

    let url = ''
    let data = {}
    if (loginType === 'password') {
      if (!password) {
        wx.showToast({ title: '请输入密码', icon: 'none' })
        return
      }
      url = `${api.getBaseUrl()}/user/app-login`
      data = { phone, password }
    } else {
      if (!code) {
        wx.showToast({ title: '请输入验证码', icon: 'none' })
        return
      }
      url = `${api.getBaseUrl()}/user/mobile-login`
      data = { phone, code }
    }

    wx.request({
      url,
      method: 'POST',
      data,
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
          const message = res.data.message || '登录失败'
          // 从未设置过密码的账号，引导去重置密码
          if (message.indexOf('未设置密码') >= 0) {
            wx.showModal({
              title: '提示',
              content: message,
              confirmText: '去重置',
              cancelText: '取消',
              success: (r) => {
                if (r.confirm) {
                  this.setData({ mode: 'reset', loginType: 'code', password: '' })
                }
              }
            })
            return
          }
          wx.showToast({ title: message, icon: 'none' })
        }
      },
      fail: () => {
        wx.showToast({ title: '网络错误', icon: 'none' })
      }
    })
  },

  // 注册
  onRegister() {
    const { realName, idCard, role, phone, code, password, confirmPassword } = this.data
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
    if (!password || password.length < 6 || password.length > 20) {
      wx.showToast({ title: '密码需为 6-20 位', icon: 'none' })
      return
    }
    if (password !== confirmPassword) {
      wx.showToast({ title: '两次输入的密码不一致', icon: 'none' })
      return
    }

    wx.request({
      url: `${api.getBaseUrl()}/user/register`,
      method: 'POST',
      data: { realName, idCard, role, phone, code, password },
      header: { 'Content-Type': 'application/json' },
      success: (res) => {
        if (res.data.code === 200) {
          wx.showToast({ title: '注册成功，请登录', icon: 'success' })
          setTimeout(() => {
            this.setData({ mode: 'login', loginType: 'code', code: '', password: '', confirmPassword: '' })
          }, 1500)
        } else {
          wx.showToast({ title: res.data.message || '注册失败', icon: 'none' })
        }
      },
      fail: () => {
        wx.showToast({ title: '网络错误', icon: 'none' })
      }
    })
  },

  // 重置密码（手机号 + 验证码 + 新密码）
  onResetPassword() {
    const { phone, code, password, confirmPassword } = this.data
    if (!phone || phone.length !== 11) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }
    if (!code) {
      wx.showToast({ title: '请输入验证码', icon: 'none' })
      return
    }
    if (!password || password.length < 6 || password.length > 20) {
      wx.showToast({ title: '密码需为 6-20 位', icon: 'none' })
      return
    }
    if (password !== confirmPassword) {
      wx.showToast({ title: '两次输入的密码不一致', icon: 'none' })
      return
    }

    wx.request({
      url: `${api.getBaseUrl()}/user/set-password`,
      method: 'POST',
      data: { phone, code, password },
      header: { 'Content-Type': 'application/json' },
      success: (res) => {
        if (res.data.code === 200) {
          wx.showToast({ title: '密码已重置，请登录', icon: 'success' })
          setTimeout(() => {
            this.setData({ mode: 'login', loginType: 'password', code: '', confirmPassword: '' })
          }, 1500)
        } else {
          wx.showToast({ title: res.data.message || '重置失败', icon: 'none' })
        }
      },
      fail: () => {
        wx.showToast({ title: '网络错误', icon: 'none' })
      }
    })
  }
})
