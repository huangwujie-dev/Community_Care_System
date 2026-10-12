// components/record-sheet —— 健康记录弹层（底部半屏）
//
// 交互约定：
//   · 从底部上滑出现；顶部有一条短横线（下拉关闭的手柄）
//   · 头部左上角「取消」、右上角「保存修改」——按钮常驻顶部，不随内容滚动
//   · 表单区域用显式高度的 scroll-view 承载（Skyline 竖向滚动必须显式高度），可上下滚动
//   · 顶部手柄/头部下拉，或表单已滚到顶时继续下拉 → 松手超过阈值即关闭
//
// 位置动画只用一个 px 位移量 offset 表达（行内 transform: translateY(offset px)）：
//   关闭态 offset = sheetHeight + 余量（整块停在屏幕外，不遮挡页面）
//   打开态 offset = 0
//   拖动中 offset = 手指位移（此时 .sheet--dragging 关掉 transition，保证跟手）
const api = require('../../utils/api.js')
const safeArea = require('../../utils/safe-area.js')

const { safeBottom } = safeArea.getSafeArea()

const GRIP_PX = 26        // 与 wxss 的 .sheet-grip(52rpx) 对应
const HEADER_PX = 50      // 与 wxss 的 .sheet-header(100rpx) 对应
const SHEET_RATIO = 0.78  // 弹层高度占屏幕比例
const MIN_BODY_PX = 200   // 表单区最小高度
const OFFSCREEN_GAP = 60  // 关闭态额外下移量，确保完全移出屏幕
const CLOSE_DRAG = 90     // 下拉超过该距离(px)松手即关闭
const MAX_DRAG = 280      // 最大跟手位移，避免拖出屏幕太远
const OPEN_TICK = 30      // 挂载与位移到位之间的间隔(ms)，保证进场过渡可见
const ANIM_MS = 320       // 与 wxss transition 时长一致

function pad2(n) {
  return String(n).padStart(2, '0')
}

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
  return {
    id: '',
    ownerId: '',
    recordDate: '',
    recordTime: '',
    systolic: '',
    diastolic: '',
    bloodSugar: '',
    heartRate: '',
    notes: ''
  }
}

/** 新增时的默认记录时间：今天 + 当前时刻 */
function nowParts() {
  const d = new Date()
  return {
    recordDate: d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()),
    recordTime: pad2(d.getHours()) + ':' + pad2(d.getMinutes())
  }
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
    isEdit: false,
    form: emptyForm()
  },

  lifetimes: {
    attached() {
      // 弹层高度 = 屏高 × 比例；扣除手柄/头部/底部安全区后即表单滚动区高度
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
     * 打开弹层。
     * @param {string|number} [recordId] 有值=编辑已有记录（回填详情）；空=新增
     */
    open(recordId) {
      const id = recordId ? String(recordId) : ''
      this._clearTimer()
      this._scrollTop = 0
      this._touch = null
      this.setData({
        visible: true,
        show: false,
        dragging: false,
        offset: this.data.sheetHeight + OFFSCREEN_GAP,
        isEdit: !!id,
        form: Object.assign(emptyForm(), id ? { id } : nowParts())
      })
      // 先挂在屏幕外，下一拍再位移到 0：进场才是「从下向上出现」
      this._animTimer = setTimeout(() => {
        this._animTimer = null
        this.setData({ show: true, offset: 0 })
      }, OPEN_TICK)
      if (id) this.loadDetail(id)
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

    /** 编辑模式：拉取原记录并回填表单 */
    loadDetail(id) {
      api.getHealthRecordDetail(id).then((res) => {
        const d = res.data || res || {}
        if (!d.id) {
          wx.showToast({ title: '记录不存在', icon: 'none' })
          this.close()
          return
        }
        // 后端返回 "yyyy-MM-dd HH:mm"（兼容带 T 的 ISO 串）
        const dt = String(d.recordDate || '').replace('T', ' ')
        const seg = dt.split(' ')
        const bp = String(d.bloodPressure || '').split('/')
        this.setData({
          // 以详情返回的 id 为准（更新接口必须带上它）
          'form.id': d.id != null ? String(d.id) : '',
          'form.ownerId': d.userId || '',
          'form.recordDate': seg[0] || '',
          'form.recordTime': (seg[1] || '').slice(0, 5),
          'form.systolic': bp[0] || '',
          'form.diastolic': bp[1] || '',
          'form.bloodSugar': d.bloodSugar != null ? String(d.bloodSugar) : '',
          'form.heartRate': d.heartRate != null ? String(d.heartRate) : '',
          'form.notes': d.notes || ''
        })
      }).catch(() => {
        wx.showToast({ title: '加载失败', icon: 'none' })
      })
    },

    /* ---------- 表单输入 ---------- */
    onDateChange(e) { this.setData({ 'form.recordDate': e.detail.value }) },
    onTimeChange(e) { this.setData({ 'form.recordTime': e.detail.value }) },
    onSystolicInput(e) { this.setData({ 'form.systolic': e.detail.value }) },
    onDiastolicInput(e) { this.setData({ 'form.diastolic': e.detail.value }) },
    onSugarInput(e) { this.setData({ 'form.bloodSugar': e.detail.value }) },
    onHeartRateInput(e) { this.setData({ 'form.heartRate': e.detail.value }) },
    onNotesInput(e) { this.setData({ 'form.notes': e.detail.value }) },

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
        // 手柄/头部区域随时可下拉；表单区域只有已滚到顶时才接管（否则让给滚动）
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
        // 往回推：复位，把控制权交还给滚动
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
      // 松手：超过阈值关闭，否则弹回原位
      if (this.data.offset > CLOSE_DRAG) this.close()
      else this.setData({ dragging: false, offset: 0 })
    },

    /* ---------- 提交 ---------- */
    onSubmit() {
      const f = this.data.form
      if (!f.recordDate) {
        wx.showToast({ title: '请选择日期', icon: 'none' })
        return
      }
      if (!f.recordTime) {
        wx.showToast({ title: '请选择时间', icon: 'none' })
        return
      }
      if (!f.systolic && !f.diastolic && !f.bloodSugar && !f.heartRate) {
        wx.showToast({ title: '请至少填写一项指标', icon: 'none' })
        return
      }
      const userInfo = wx.getStorageSync('userInfo') || {}
      const userId = f.ownerId || userInfo.id
      if (!userId) {
        wx.showToast({ title: '请先登录', icon: 'none' })
        return
      }

      const bloodPressure = (f.systolic && f.diastolic)
        ? (f.systolic + '/' + f.diastolic)
        : (f.systolic || f.diastolic || null)

      const data = {
        userId,
        // 精确到分钟：yyyy-MM-dd HH:mm
        recordDate: f.recordDate + ' ' + f.recordTime,
        bloodPressure,
        bloodSugar: f.bloodSugar || null,
        heartRate: f.heartRate || null,
        notes: f.notes
      }

      wx.showLoading({ title: '保存中...' })
      const task = this.data.isEdit
        ? api.updateHealthRecord(Object.assign({ id: f.id }, data))
        : api.saveHealthRecord(data)

      task.then((res) => {
        wx.hideLoading()
        if (res.code === 200) {
          wx.showToast({ title: this.data.isEdit ? '修改成功' : '保存成功', icon: 'success' })
          // 通知页面重新拉取列表，随后收起弹层
          this.triggerEvent('saved')
          setTimeout(() => this.close(), 700)
        } else {
          wx.showToast({ title: res.message || '保存失败', icon: 'none' })
        }
      }).catch(() => {
        wx.hideLoading()
        wx.showToast({ title: '保存失败', icon: 'none' })
      })
    }
  }
})
