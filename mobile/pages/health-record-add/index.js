const api = require('../../utils/api.js')

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

/** 数字补零到两位（月/日/时/分） */
function pad2(n) {
  return String(n).padStart(2, '0')
}

/** Date -> "HH:mm" */
function timeText(d) {
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes())
}

Page({
  data: {
    statusBarHeight,
    safeBottom,
    id: '',            // 有值表示「编辑已有记录」
    isEdit: false,
    ownerId: '',       // 记录归属的老人 userId（编辑时沿用原记录，避免改错人）
    recordDate: '',    // YYYY-MM-DD
    recordTime: '',    // HH:mm
    systolic: '',
    diastolic: '',
    bloodSugar: '',
    heartRate: '',
    notes: ''
  },

  onLoad(options) {
    const id = options && options.id ? String(options.id) : ''
    if (id) {
      this.setData({ id, isEdit: true })
      this.loadDetail(id)
      return
    }
    // 新增：默认「今天 + 当前时刻」
    const now = new Date()
    this.setData({
      recordDate: now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate()),
      recordTime: timeText(now)
    })
  },

  /** 编辑模式：拉取原记录并回填表单 */
  loadDetail(id) {
    wx.showLoading({ title: '加载中...' })
    api.getHealthRecordDetail(id).then((res) => {
      wx.hideLoading()
      const d = res.data || res || {}
      if (!d.id) {
        wx.showToast({ title: '记录不存在', icon: 'none' })
        setTimeout(() => wx.navigateBack(), 1200)
        return
      }
      // 后端返回 "yyyy-MM-dd HH:mm"（兼容带 T 的 ISO 串）
      const dt = String(d.recordDate || '').replace('T', ' ')
      const seg = dt.split(' ')
      const bp = String(d.bloodPressure || '').split('/')
      this.setData({
        ownerId: d.userId || '',
        recordDate: seg[0] || '',
        recordTime: (seg[1] || '').slice(0, 5),
        systolic: bp[0] || '',
        diastolic: bp[1] || '',
        bloodSugar: d.bloodSugar != null ? String(d.bloodSugar) : '',
        heartRate: d.heartRate != null ? String(d.heartRate) : '',
        notes: d.notes || ''
      })
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '加载失败', icon: 'none' })
    })
  },

  onDateChange(e) {
    this.setData({ recordDate: e.detail.value })
  },

  onTimeChange(e) {
    this.setData({ recordTime: e.detail.value })
  },

  onSystolicInput(e) { this.setData({ systolic: e.detail.value }) },
  onDiastolicInput(e) { this.setData({ diastolic: e.detail.value }) },
  onSugarInput(e) { this.setData({ bloodSugar: e.detail.value }) },
  onHeartRateInput(e) { this.setData({ heartRate: e.detail.value }) },
  onNotesInput(e) { this.setData({ notes: e.detail.value }) },

  onSubmit() {
    const { id, isEdit, ownerId, recordDate, recordTime, systolic, diastolic, bloodSugar, heartRate, notes } = this.data
    if (!recordDate) {
      wx.showToast({ title: '请选择日期', icon: 'none' })
      return
    }
    if (!recordTime) {
      wx.showToast({ title: '请选择时间', icon: 'none' })
      return
    }
    if (!systolic && !diastolic && !bloodSugar && !heartRate) {
      wx.showToast({ title: '请至少填写一项指标', icon: 'none' })
      return
    }
    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = ownerId || userInfo.id
    if (!userId) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }

    const bloodPressure = (systolic && diastolic)
      ? (systolic + '/' + diastolic)
      : (systolic || diastolic || null)

    const data = {
      userId,
      // 精确到分钟：yyyy-MM-dd HH:mm
      recordDate: recordDate + ' ' + recordTime,
      bloodPressure,
      bloodSugar: bloodSugar || null,
      heartRate: heartRate || null,
      notes
    }

    wx.showLoading({ title: '保存中...' })
    const task = isEdit
      ? api.updateHealthRecord(Object.assign({ id }, data))
      : api.saveHealthRecord(data)

    task.then(res => {
      wx.hideLoading()
      if (res.code === 200) {
        wx.showToast({ title: isEdit ? '修改成功' : '保存成功', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 1200)
      } else {
        wx.showToast({ title: res.message || '保存失败', icon: 'none' })
      }
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '保存失败', icon: 'none' })
    })
  },

  goBack() {
    wx.navigateBack()
  }
})
