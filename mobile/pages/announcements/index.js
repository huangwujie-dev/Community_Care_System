const api = require('../../utils/api.js')
const nav = require('../../utils/nav.js')

// 公告类型 → 标签配色类名（与首页/详情页保持一致：通知-红 活动-绿 提醒-蓝）
const TAG_CLASS = { '通知': 'tag--notice', '活动': 'tag--activity', '提醒': 'tag--remind' }

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    safeBottom,
    list: [],
    loaded: false,
    refreshing: false
  },

  onLoad() {
    this.loadList()
  },

  onShow() {
    // 返回本页即解锁导航，保证「返回后立刻点另一个公告卡片」一定有效
    nav.reset()
    // 从详情页返回或平台新发布公告后刷新（首屏由 onLoad 负责，避免重复请求）
    // 等转场结束再刷新，避免 setData 重建列表落在转场窗口内吞掉点击
    if (this._loaded) nav.afterTransition(this, () => this.loadList())
  },

  // 离开页面时取消待执行的刷新
  onHide() {
    nav.cancelTransition(this)
  },

  /* 加载全部已发布公告（按发布时间倒序，由后端排序） */
  loadList(done) {
    api.getAnnouncements().then(res => {
      // request 返回的是 R 结构体 {code, data}
      const raw = Array.isArray(res && res.data) ? res.data : (Array.isArray(res) ? res : [])
      const list = raw.map(item => ({
        id: item.id,
        tag: item.type || '通知',
        tagClass: TAG_CLASS[item.type] || 'tag--notice',
        title: item.title || '',
        summary: String(item.content || '').replace(/\s+/g, ' ').substring(0, 60),
        publisher: item.publisherName || '平台运营',
        time: String(item.publishTime || item.createTime || '').replace('T', ' ').substring(0, 16),
        // 公告封面图（后端 image 相对路径），无图则不渲染缩略图
        cover: item.image ? api.resolveFileUrl(item.image) : ''
      }))
      this._loaded = true
      this.setData({ list, loaded: true })
      if (done) done()
    }).catch(() => {
      this._loaded = true
      this.setData({ list: [], loaded: true })
      if (done) done()
    })
  },

  // 下拉刷新
  onRefresh() {
    this.setData({ refreshing: true })
    this.loadList(() => this.setData({ refreshing: false }))
  },

  // 点击公告查看详情
  onAnnouncementTap(e) {
    const id = e.currentTarget.dataset.id
    if (id) nav.open('/pages/announcement-detail/index?id=' + id)
  }
})
