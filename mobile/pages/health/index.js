Page({
  data: {
    userInfo: {
      name: '张爷爷',
      age: 72,
      gender: '男'
    },
    healthRecords: [
      {
        id: 1,
        date: '2026-09-08 08:30',
        metrics: '血压 125/82 · 血糖 6.2 · 心率 78',
        note: '早晨空腹测量，指标正常'
      },
      {
        id: 2,
        date: '2026-09-07 18:00',
        metrics: '血压 130/85 · 血糖 6.8 · 心率 82',
        note: '晚饭后测量，血糖略高'
      },
      {
        id: 3,
        date: '2026-09-06 08:15',
        metrics: '血压 122/80 · 血糖 5.9 · 心率 76',
        note: '早晨空腹测量，指标良好'
      },
      {
        id: 4,
        date: '2026-09-05 17:30',
        metrics: '血压 135/88 · 血糖 7.1 · 心率 84',
        note: '午睡后测量，血压偏高，已服药'
      },
      {
        id: 5,
        date: '2026-09-04 08:20',
        metrics: '血压 128/83 · 血糖 6.5 · 心率 80',
        note: '早晨空腹测量，指标正常'
      }
    ]
  },

  onLoad() {
    // 页面加载时可从服务端获取数据
  },

  onAddRecord() {
    wx.navigateTo({
      url: '/pages/health-record/add/index'
    })
  },

  goBack() {
    wx.navigateBack();
  }
})