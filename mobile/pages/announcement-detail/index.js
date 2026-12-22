const api = require('../../utils/api.js')

// 公告类型 → 标签配色类名（与首页保持一致）
const TAG_CLASS = { '通知': 'tag--notice', '活动': 'tag--activity', '提醒': 'tag--remind' }

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    detail: null,
    imageUrl: '',
    timeText: '',
    tagClass: 'tag--notice',
    refreshing: false,
    notFound: false
  },

  onLoad(options) {
    const id = options.id
    if (!id) {
      this.setData({ notFound: true })
      return
    }
    this._id = id
    this.loadDetail(id)
  },

  // 加载公告详情；done 为可选完成回调（下拉刷新用）
  loadDetail(id, done) {
    api.getAnnouncementDetail(id).then((res) => {
      const d = res.data || res
      if (!d || !d.id) {
        this.setData({ notFound: true })
        if (done) done()
        return
      }
      this.setData({
        detail: d,
        notFound: false,
        // 公告封面图（后端 image 相对路径 → 完整 URL），无图则模板不渲染
        imageUrl: d.image ? api.resolveFileUrl(d.image) : '',
        timeText: (d.publishTime || d.createTime || '').replace('T', ' ').substring(0, 16),
        tagClass: TAG_CLASS[d.type] || 'tag--notice'
      })
      if (done) done()
    }).catch(() => {
      this.setData({ notFound: true })
      if (done) done()
    })
  },

  // 下拉刷新
  onRefresh() {
    this.setData({ refreshing: true })
    this.loadDetail(this._id, () => this.setData({ refreshing: false }))
  }
})
