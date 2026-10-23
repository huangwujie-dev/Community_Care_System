// 登录注册页面
// 接口基地址动态取自 utils/api.js（支持自动探测 IP + 登录页底部手动切换）
const api = require('../../utils/api.js')
const family = require('../../utils/family.js')
const tabs = require('../../utils/tabs.js')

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
    serverIp: ''          // 当前后端地址，底部可点改（换 Wi-Fi 后 IP 变了不用重新编译）
  },

  onLoad() {
    // 已登录则直接跳首页
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo && userInfo.token) {
      tabs.go('home')
    }
    this.refreshServerIp()
    // 启动时静默自动探测可用服务器地址（电脑 IP 变了也能自动连上）
    api.autoDetectServer().then(() => this.refreshServerIp()).catch(() => {})
  },

  /** 刷新底部显示的服务器地址 */
  refreshServerIp() {
    this.setData({ serverIp: api.getServerIp() })
  },

  /**
   * 手动修改服务器地址。
   * 真机预览连不上后端时，这是唯一补救入口（小程序没有获取电脑 IP 的 API）。
   */
  onEditServer() {
    const before = api.getServerIp()
    api.promptServerAddress().then((ip) => {
      this.refreshServerIp()
      if (ip) {
        wx.showToast({ title: '已连接 ' + ip, icon: 'none' })
        return
      }
      // 取消 = 地址没变，静默返回；填了新地址但探测不通 = 明确报原因
      if (api.getServerIp() !== before) {
        wx.showModal({
          title: '连不上后端',
          content: '地址已保存，但仍无法连接。请确认：\n1. 后端服务已启动\n2. 手机和电脑连同一个 Wi-Fi\n3. Windows 防火墙放行 8080 端口',
          showCancel: false,
          confirmText: '知道了'
        })
      }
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
          // 验证码只发服务端通道（演示环境打印在服务端控制台），接口不回传
          wx.showToast({ title: '验证码已发送', icon: 'none', duration: 3000 })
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
            tabs.go('home')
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
