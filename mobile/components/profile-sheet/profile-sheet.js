// components/profile-sheet —— 修改个人信息弹层（底部半屏）
//
// 交互与 record-sheet 完全一致（上滑进场 / 手柄下拉关闭 / 头部按钮常驻 / 表单区显式高度），
// 只是表单内容换成昵称、手机号、身份证号，保存走 PUT /user/update。
const api = require('../../utils/api.js')
const safeArea = require('../../utils/safe-area.js')

const { safeBottom } = safeArea.getSafeArea()

const GRIP_PX = 26        // 与 wxss 的 .sheet-grip(52rpx) 对应
const HEADER_PX = 50      // 与 wxss 的 .sheet-header(100rpx) 对应
const SHEET_RATIO = 0.78  // 弹层高度占屏幕比例
const MIN_BODY_PX = 200   // 表单区最小高度
const OFFSCREEN_GAP = 60  // 关闭态额外下移量，确保完全移出屏幕
const CLOSE_DRAG = 90     // 下拉超过该距离(px)松手即关闭
const MAX_DRAG = 280      // 最大跟手位移
const OPEN_TICK = 30      // 挂载与位移到位之间的间隔(ms)
const ANIM_MS = 320       // 与 wxss transition 时长一致

/** 可用窗口高度（px）；取不到时按 iPhone 常见值兜底 */
function screenHeight() {
  try {
    const win = (typeof wx.getWindowInfo === 'function' && wx.getWindowInfo()) || wx.getSystemInfoSync()
    return win.windowHeight || 667
  } catch (e) {
    return 667
  }
}

function emptyForm() {
  return { id: '', realName: '', phone: '', idCard: '', gender: 0 }
}

/** 身份证第 17 位：奇数为男、偶数为女 */
function genderFromIdCard(idCard) {
  if (!/^\d{17}[\dXx]$/.test(String(idCard || ''))) return null
  const n = Number(String(idCard).charAt(16))
  return n % 2 === 1 ? 1 : 2
}

Component({
  data: {
    visible: false,
    show: false,
    dragging: false,
    offset: 9999,
    sheetHeight: 0,
    bodyHeight: MIN_BODY_PX,
    safeBottom,
    genderOptions: ['未填写', '男', '女'],
    form: emptyForm()
  },

  lifetimes: {
    attached() {
      const sheetHeight = Math.round(screenHeight() * SHEET_RATIO)
      const bodyHeight = Math.max(MIN_BODY_PX, sheetHeight - GRIP_PX - HEADER_PX - safeBottom)
      this._animTimer = null
      this._scrollTop = 0
      this._touch = null
      this.setData({
        sheetHeight,
        bodyHeight,
        offset: sheetHeight + OFFSCREEN_GAP
      })
    },
    detached() {
      this._clearTimer()
    }
  },

  methods: {
    /**
     * 打开弹层：先填本地缓存（昵称/手机号），再拉详情补全身份证号
     */
    open() {
      const userInfo = wx.getStorageSync('userInfo') || {}
      if (!userInfo.id) {
        wx.showToast({ title: '登录状态异常，请重新登录', icon: 'none' })
        return
      }
      this._clearTimer()
      this._scrollTop = 0
      this._touch = null
      this.setData({
        visible: true,
        show: false,
        dragging: false,
        offset: this.data.sheetHeight + OFFSCREEN_GAP,
        form: {
          id: String(userInfo.id),
          realName: userInfo.realName || '',
          phone: userInfo.phone || '',
          idCard: userInfo.idCard || '',
          gender: Number(userInfo.gender) || 0
        }
      })
      this._animTimer = setTimeout(() => {
        this._animTimer = null
        this.setData({ show: true, offset: 0 })
      }, OPEN_TICK)
      this.loadDetail(String(userInfo.id))
    },

    /** 详情优先：身份证号只在详情接口里返回，登录缓存没有 */
    loadDetail(id) {
      api.getUserDetail(id).then((res) => {
        const d = res.data || res || {}
        const patch = {}
        if (d.realName) patch['form.realName'] = d.realName
        if (d.phone) patch['form.phone'] = d.phone
        if (d.idCard) patch['form.idCard'] = d.idCard
        if (d.gender != null) patch['form.gender'] = Number(d.gender) || 0
        // 性别未填但身份证完整：按第 17 位推断，省得用户再选一次
        if ((!d.gender || Number(d.gender) === 0)) {
          const g = genderFromIdCard(d.idCard || this.data.form.idCard)
          if (g) patch['form.gender'] = g
        }
        if (Object.keys(patch).length) this.setData(patch)
      }).catch(() => {
        // 详情拉不到不影响修改：本地缓存的昵称/手机号仍可编辑保存
      })
    },

    /** 关闭弹层：先滑出屏幕，动画结束再卸载 */
    close() {
      if (!this.data.visible) return
      this._clearTimer()
      this._touch = null
      this.setData({
        show: false,
        dragging: false,
        offset: this.data.sheetHeight + OFFSCREEN_GAP
      })
      this._animTimer = setTimeout(() => {
        this._animTimer = null
        this.setData({ visible: false })
      }, ANIM_MS)
      this.triggerEvent('close')
    },

    onCancel() {
      this.close()
    },

    onMaskTap() {
      this.close()
    },

    _clearTimer() {
      if (this._animTimer) {
        clearTimeout(this._animTimer)
        this._animTimer = null
      }
    },

    /* ---------- 表单输入 ---------- */
    onNameInput(e) { this.setData({ 'form.realName': e.detail.value }) },
    onPhoneInput(e) { this.setData({ 'form.phone': e.detail.value }) },
    onGenderChange(e) { this.setData({ 'form.gender': Number(e.detail.value) || 0 }) },
    onIdCardInput(e) {
      const idCard = e.detail.value || ''
      const patch = { 'form.idCard': idCard }
      // 只在性别还是「未填写」时自动推断，避免覆盖用户手动选择
      if (!this.data.form.gender) {
        const g = genderFromIdCard(idCard)
        if (g) patch['form.gender'] = g
      }
      this.setData(patch)
    },

    /** 表单滚动：记录 scrollTop —— 只有滚到顶部时才允许「下拉关闭」 */
    onBodyScroll(e) {
      this._scrollTop = (e.detail && e.detail.scrollTop) || 0
    },

    /* ---------- 下拉关闭手势 ---------- */
    onTouchStart(e) {
      const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0])
      if (!t) return
      const zone = (e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.zone) || ''
      this._touch = {
        y: t.clientY,
        allow: zone === 'head' ? true : (this._scrollTop <= 2),
        active: false
      }
    },

    onTouchMove(e) {
      const s = this._touch
      if (!s || !s.allow) return
      const t = e.touches && e.touches[0]
      if (!t) return
      const dy = t.clientY - s.y
      if (dy <= 0) {
        if (s.active) {
          s.active = false
          this.setData({ dragging: false, offset: 0 })
        }
        return
      }
      s.active = true
      this.setData({ dragging: true, offset: Math.min(dy, MAX_DRAG) })
    },

    onTouchEnd() {
      const s = this._touch
      this._touch = null
      if (!s || !s.active) {
        if (this.data.dragging) this.setData({ dragging: false, offset: 0 })
        return
      }
      if (this.data.offset > CLOSE_DRAG) this.close()
      else this.setData({ dragging: false, offset: 0 })
    },

    /* ---------- 提交 ---------- */
    onSubmit() {
      const f = this.data.form
      const realName = String(f.realName || '').trim()
      const phone = String(f.phone || '').trim()
      const idCard = String(f.idCard || '').trim()

      if (!realName) {
        wx.showToast({ title: '昵称不能为空', icon: 'none' })
        return
      }
      if (realName.length > 12) {
        wx.showToast({ title: '昵称最多 12 个字', icon: 'none' })
        return
      }
      if (!/^1\d{10}$/.test(phone)) {
        wx.showToast({ title: '请输入 11 位手机号', icon: 'none' })
        return
      }
      if (idCard && !/^\d{17}[\dXx]$/.test(idCard)) {
        wx.showToast({ title: '身份证号应为 18 位', icon: 'none' })
        return
      }
      if (!f.id) {
        wx.showToast({ title: '登录状态异常，请重新登录', icon: 'none' })
        return
      }

      wx.showLoading({ title: '保存中...' })
      api.updateUser({
        id: Number(f.id),
        realName,
        phone,
        idCard: idCard || null,
        gender: Number(f.gender) || 0
      }).then((res) => {
        wx.hideLoading()
        // 后端更新 0 行会返回 code!=200 / data=false，一律视为失败，避免「提示成功但库里没变」
        const ok = res && (res.code === 200 || res.code === 0 || res.success) && res.data !== false
        if (!ok) {
          const tip = res && res.code === 401 ? '登录已过期，请重新登录' : ((res && res.message) || '保存失败')
          wx.showToast({ title: tip, icon: 'none' })
          return
        }
        // 同步本地缓存：首页问候语、健康档案姓名、我的页手机号都读这份缓存
        const cached = wx.getStorageSync('userInfo') || {}
        cached.realName = realName
        cached.phone = phone
        if (idCard) cached.idCard = idCard
        cached.gender = Number(f.gender) || 0
        wx.setStorageSync('userInfo', cached)

        wx.showToast({ title: '资料已更新', icon: 'success' })
        this.triggerEvent('saved', { realName, phone })
        setTimeout(() => this.close(), 700)
      }).catch(() => {
        wx.hideLoading()
        wx.showToast({ title: '保存失败，请重试', icon: 'none' })
      })
    }
  }
})
