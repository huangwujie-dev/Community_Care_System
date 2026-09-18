const api = require('../../utils/api.js')

Page({
  data: {
    recordDate: '',
    systolic: '',
    diastolic: '',
    bloodSugar: '',
    heartRate: '',
    notes: ''
  },

  onLoad() {
    const now = new Date()
    const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')
    this.setData({ recordDate: today })
  },

  onDateChange(e) {
    this.setData({ recordDate: e.detail.value })
  },

  onSystolicInput(e) { this.setData({ systolic: e.detail.value }) },
  onDiastolicInput(e) { this.setData({ diastolic: e.detail.value }) },
  onSugarInput(e) { this.setData({ bloodSugar: e.detail.value }) },
  onHeartRateInput(e) { this.setData({ heartRate: e.detail.value }) },
  onNotesInput(e) { this.setData({ notes: e.detail.value }) },

  onSubmit() {
    const { recordDate, systolic, diastolic, bloodSugar, heartRate, notes } = this.data
    if (!recordDate) {
      wx.showToast({ title: '请选择日期', icon: 'none' })
      return
    }
    if (!systolic && !diastolic && !bloodSugar && !heartRate) {
      wx.showToast({ title: '请至少填写一项指标', icon: 'none' })
      return
    }
    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = userInfo.id
    if (!userId) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }

    const bloodPressure = (systolic && diastolic)
      ? (systolic + '/' + diastolic)
      : (systolic || diastolic || null)

    const data = {
      userId,
      recordDate,
      bloodPressure,
      bloodSugar: bloodSugar || null,
      heartRate: heartRate || null,
      notes
    }

    wx.showLoading({ title: '保存中...' })
    api.saveHealthRecord(data).then(res => {
      wx.hideLoading()
      if (res.code === 200) {
        wx.showToast({ title: '保存成功', icon: 'success' })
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
