const api = require('../../utils/api')
const nav = require('../../utils/nav.js')

const RELATIONS = ['子女', '配偶', '孙子女', '兄弟姐妹', '其他亲属']

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    safeBottom,
    relations: RELATIONS,
    form: {
      realName: '',
      idCard: '',
      relation: '',
      phone: '',
      code: '',
      password: ''
    },
    countdown: 0,
    submitting: false,
    refreshing: false,
    binds: []
  },

  onLoad() {
    this.loadBinds()
  },

  onShow() {
    // 返回本页即解锁导航
    nav.reset()
    // 绑定成功返回页面后刷新列表；等转场结束再刷新，避免 setData 落在转场窗口内吞掉点击
    nav.afterTransition(this, () => this.loadBinds())
  },

  // 离开页面时取消待执行的刷新
  onHide() {
    nav.cancelTransition(this)
  },

  // 查询当前老人已绑定的亲属（联亲属账号取姓名/手机号）；done 为可选完成回调（下拉刷新用）
  loadBinds(done) {
    const userInfo = wx.getStorageSync('userInfo') || {}
    if (!userInfo.id) {
      if (done) done()
      return
    }
    api.getFamilyBinds(userInfo.id).then((res) => {
      const list = res.data || res || []
      const mine = list.filter((b) => String(b.elderlyUserId) === String(userInfo.id))
      if (!mine.length) {
        this.setData({ binds: [] })
        if (done) done()
        return
      }
      Promise.all(mine.map((b) =>
        api.getUserDetail(b.familyUserId).then((r) => {
          const u = r.data || r || {}
          const name = u.realName || '亲属'
          return {
            familyUserId: b.familyUserId,
            name,
            avatar: name.charAt(0),
            phone: u.phone || '',
            relation: b.relation || '亲属'
          }
        }).catch(() => ({
          familyUserId: b.familyUserId,
          name: '亲属',
          avatar: '亲',
          phone: '',
          relation: b.relation || '亲属'
        }))
      )).then((binds) => {
        this.setData({ binds })
        if (done) done()
      })
    }).catch(() => {
      this.setData({ binds: [] })
      if (done) done()
    })
  },

  // 下拉刷新
  onRefresh() {
    this.setData({ refreshing: true })
    this.loadBinds(() => this.setData({ refreshing: false }))
  },

  onUnload() {
    if (this._timer) clearInterval(this._timer)
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field
    // type="number" 的输入框 detail.value 可能是数字类型，统一转字符串（否则 .length 判断失效）
    const v = e.detail.value == null ? '' : String(e.detail.value)
    this.setData({ ['form.' + field]: v })
  },

  onRelationChange(e) {
    this.setData({ 'form.relation': RELATIONS[Number(e.detail.value)] })
  },

  // 发送验证码（开发环境直接返回验证码并提示）
  onSendCode() {
    const { countdown } = this.data
    if (countdown > 0) return
    const phone = String(this.data.form.phone || '').trim()
    if (!/^1\d{10}$/.test(phone)) {
      wx.showToast({ title: '请先输入正确的手机号', icon: 'none' })
      return
    }
    api.sendCode(phone).then((res) => {
      if (res.code === 200) {
        // 验证码只发服务端通道（演示环境打印在服务端控制台），接口不回传
        wx.showToast({ title: '验证码已发送', icon: 'none', duration: 3000 })
        let t = 60
        this.setData({ countdown: t })
        this._timer = setInterval(() => {
          t--
          if (t <= 0) {
            clearInterval(this._timer)
            this.setData({ countdown: 0 })
          } else {
            this.setData({ countdown: t })
          }
        }, 1000)
      } else {
        wx.showToast({ title: res.message || '发送失败', icon: 'none' })
      }
    }).catch(() => {
      wx.showToast({ title: '网络错误', icon: 'none' })
    })
  },

  validate() {
    const f = this.data.form
    if (!f.realName.trim()) return '请填写亲属姓名'
    if (!/^\d{17}[\dXx]$/.test(f.idCard.trim())) return '身份证号应为 18 位'
    if (!f.relation) return '请选择亲属关系'
    if (!/^1\d{10}$/.test(f.phone)) return '手机号格式不正确'
    if (!f.code) return '请填写验证码'
    if (f.password.length < 6 || f.password.length > 20) return '密码应为 6-20 位'
    return ''
  },

  onSubmit() {
    if (this.data.submitting) return
    const msg = this.validate()
    if (msg) {
      wx.showToast({ title: msg, icon: 'none' })
      return
    }
    const f = this.data.form
    this.setData({ submitting: true })
    api.bindFamily({
      realName: f.realName.trim(),
      idCard: f.idCard.trim(),
      relation: f.relation,
      phone: f.phone,
      code: f.code,
      password: f.password
    }).then((res) => {
      if (res.code === 200) {
        wx.showModal({
          title: '绑定成功',
          content: `亲属账号已创建，手机号 ${f.phone} 可用「手机号 + 密码」登录小程序`,
          showCancel: false,
          success: () => wx.navigateBack()
        })
      } else {
        wx.showToast({ title: res.message || '绑定失败', icon: 'none' })
      }
    }).catch(() => {
      wx.showToast({ title: '网络错误', icon: 'none' })
    }).finally(() => {
      this.setData({ submitting: false })
    })
  }
})
