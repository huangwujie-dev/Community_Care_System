// ⚠️ 本文件由 scripts/gen-tab-panes.cjs 从 pages/index/index.js 自动生成，请勿直接修改。
// 需要调整页面逻辑/样式，请改源文件后重跑： node scripts/gen-tab-panes.cjs
const { toComponent } = require('../../../utils/tab-pane.js')
const api = require('../../../utils/api.js')
const family = require('../../../utils/family.js')
const nav = require('../../../utils/nav.js')
const safeArea = require('../../../utils/safe-area.js')
const tabs = require('../../../utils/tabs.js')
const { loadWeather } = require('../../../utils/weather.js')

const WEATHER_DEBUG = true

// 社区列表兜底种子数据（接口未就绪时保证弹层可预览与选择）
const SEED_COMMUNITIES = [
  { id: 1, name: '阳光花园社区', district: '阳光片区', address: '阳光花园小区 1 号楼' },
  { id: 2, name: '幸福里社区', district: '幸福片区', address: '幸福里小区 3 号楼' },
  { id: 3, name: '和平康养社区', district: '和平片区', address: '和平路 18 号院' }
]

// 弹层列表左侧彩色小标签（还原设计稿多色标签视觉）
const BADGE_THEMES = [
  { label: '社区', cls: 'badge--blue' },
  { label: '康养', cls: 'badge--pink' },
  { label: '家园', cls: 'badge--mint' },
  { label: '街道', cls: 'badge--cyan' }
]

const { safeBottom } = safeArea.getSafeArea()

/**
 * 服务封面图：后端 care_provider_service.images 是 JSON 数组字符串
 * （如 '["/upload/service/2026/09/x.jpg"]'），第一张即封面（PC 服务管理里标「封面」）。
 * 早期数据可能是逗号分隔的裸路径，解析失败时按逗号兜底；都没有返回 ''（前端回退插画底图）。
 */
function coverOfService(imagesJson) {
  if (!imagesJson) return ''
  const raw = String(imagesJson).trim()
  try {
    const arr = JSON.parse(raw)
    if (Array.isArray(arr)) {
      return arr.length && arr[0] ? api.resolveFileUrl(arr[0]) : ''
    }
  } catch (e) {
    // 非 JSON 的旧数据，走下面的逗号兜底
  }
  const first = raw.split(',')[0].replace(/[\s[\]"']/g, '')
  return first ? api.resolveFileUrl(first) : ''
}

Component(toComponent({
  data: {
    safeBottom,
    userInfo: {
      name: '用户'
    },
    greeting: '上午好',
    communityId: '',
    communityName: '',
    avatarUrl: '/images/default-avatar.png',
    weather: { city: '', icon: '⛅', temp: '' },
    weatherFail: false,
    isFamily: false,
    targetName: '',
    hasTarget: false,

    // 顶部 5 宫格快捷金刚区
    quickFive: [
      { id: 'community', label: '我的社区', iconCls: 'qicon--pink' },
      { id: 'call', label: '呼叫社区', iconCls: 'qicon--call' },
      { id: 'family', label: '亲属绑定', iconCls: 'qicon--family' },
      { id: 'demand', label: '发布需求', iconCls: 'qicon--coral' },
      { id: 'health', label: '健康档案', iconCls: 'qicon--mint' }
    ],

    // 服务分类与下方内容流页签
    serviceList: [
      { id: '1', name: '助餐' },
      { id: '2', name: '助浴' },
      { id: '3', name: '助医' },
      { id: '4', name: '家政清洁' }
    ],
    feedTabs: [
      { key: 'all', label: '社区公告', kind: 'news' },
      { key: '通知', label: '通知', kind: 'news' },
      { key: '活动', label: '活动', kind: 'news' },
      { key: '提醒', label: '提醒', kind: 'news' }
    ],
    activeFeedTab: 'all',
    activeFeedKind: 'news',
    announcements: [],
    filteredAnnouncements: [],
    categoryServices: [],
    loadingServices: false,
    refreshing: false,

    // 「我的社区」底部切换弹层（对应设计稿右屏）
    commSheetVisible: false,
    commSheetOpen: false,
    communityList: [],
    pendingCommunityId: ''
  },


  onLoad() {
    this.updateGreeting()
    const userInfo = wx.getStorageSync('userInfo')
    this.applyUserInfo(userInfo)
    this.applyRole(userInfo)
    this.rebuildFeedTabs(this.data.serviceList)

    this.loadAnnouncements()
    this.loadServiceCategories()
    this.loadWeather()
  },

  onShow() {
    nav.reset()
    this.updateGreeting()
    const userInfo = wx.getStorageSync('userInfo')
    this.applyUserInfo(userInfo)
    this.applyRole(userInfo)

    family.resolveTargetElderly().then((t) => {
      if (t) {
        wx.setStorageSync('targetElderly', t)
        const patch = { hasTarget: true, targetName: t.name }
        if (this.data.isFamily && t.communityName) {
          patch.communityName = t.communityName
          patch.communityId = t.communityId || ''
        }
        this.setData(patch)
      } else {
        wx.removeStorageSync('targetElderly')
        this.setData({ hasTarget: false, targetName: '' })
      }
    })

    nav.afterTransition(this, () => this.loadAnnouncements())
  },

  onHide() {
    nav.cancelTransition(this)
  },

  applyUserInfo(userInfo) {
    if (!userInfo) return
    this.setData({
      'userInfo.name': userInfo.realName || '用户',
      communityId: userInfo.communityId || '',
      communityName: userInfo.communityName || '',
      avatarUrl: api.resolveFileUrl(userInfo.avatar) || '/images/default-avatar.png'
    })
  },

  applyRole(userInfo) {
    const isFamily = !!userInfo && Number(userInfo.role) === 2
    this.setData({ isFamily })
  },

  updateGreeting() {
    const hour = new Date().getHours()
    let greeting = '上午好'
    if (hour >= 13 && hour < 18) {
      greeting = '下午好'
    } else if (hour >= 18 || hour < 5) {
      greeting = '晚上好'
    } else if (hour >= 5 && hour < 6) {
      greeting = '早上好'
    }
    this.setData({ greeting })
  },

  rebuildFeedTabs(serviceList) {
    const base = [
      { key: 'all', label: '社区公告', kind: 'news' },
      { key: '通知', label: '通知', kind: 'news' },
      { key: '活动', label: '活动', kind: 'news' },
      { key: '提醒', label: '提醒', kind: 'news' }
    ]
    const svcTabs = (serviceList || []).map((s) => ({
      key: 'svc_' + s.id,
      catId: String(s.id),
      label: s.name,
      kind: 'service'
    }))
    this.setData({ feedTabs: base.concat(svcTabs) })
  },

  /* 顶部左上角图标：智能客服/助手 & 紧急呼叫 */
  onTopAssistant() {
    if (this.data.isFamily) {
      nav.open('/pages/service-demand/index')
      return
    }
    nav.open('/pages/agent/index')
  },

  onTopCall() {
    tabs.go('sos')
  },

  onTapAvatar() {
    tabs.go('profile')
  },

  /* 5 宫格快捷入口点击 */
  onQuickFiveTap(e) {
    const id = e.currentTarget.dataset.id
    if (id === 'community') {
      this.onCommunityTap()
    } else if (id === 'call') {
      // 呼叫社区：直接拨打当前社区服务商联系电话（与底栏家属端「呼叫」同一套拨号逻辑）
      tabs.callCommunityDirect()
    } else if (id === 'family') {
      // 亲属绑定是老人在小程序里绑定家属账号的功能；家属端点击只提示，不进入老人侧页面
      if (this.data.isFamily) {
        wx.showToast({ title: '亲属绑定仅对老人账号开放', icon: 'none' })
        return
      }
      nav.open('/pages/family-bind/index')
    } else if (id === 'demand') {
      nav.open('/pages/service-demand/index')
    } else if (id === 'health') {
      tabs.go('health')
    }
  },

  /* 双列功能卡 & 公告更多 */
  onGoOrders() {
    tabs.go('orders')
  },

  onQuickService(e) {
    const routes = {
      services: '/pages/services/index',
      demand: '/pages/service-demand/index',
      announcements: '/pages/announcements/index'
    }
    const url = routes[e.currentTarget.dataset.id]
    if (url) nav.open(url)
  },

  /* 线上业务办理指南横幅：统一进「使用指南」，页内再按角色分步骤说明 */
  onGuideBannerTap() {
    nav.open('/pages/guide/index')
  },

  /* 加载社区公告 */
  loadAnnouncements() {
    return api.getAnnouncements().then((res) => {
      const list = Array.isArray(res && res.data) ? res.data : (Array.isArray(res) ? res : [])
      const announcements = list.map((item, idx) => {
        const rawSummary = String(item.content || '').replace(/\s+/g, ' ').trim()
        const tag = item.type || '通知'
        const coverCls = tag === '活动'
          ? 'art--park'
          : (tag === '提醒' ? 'art--city' : (idx % 2 === 0 ? 'art--park' : 'art--city'))
        return {
          id: item.id,
          tag,
          title: item.title || '社区通知公告',
          summary: rawSummary ? rawSummary.substring(0, 46) : (tag + ' · ' + (item.publisherName || '社区服务中心')),
          publisher: item.publisherName || '社区服务中心',
          time: String(item.publishTime || item.createTime || '').substring(0, 10),
          // 后端 care_announcement.image 为封面图相对路径（PC 发布时上传），为空则回退插画底图
          cover: (item.image || item.cover) ? api.resolveFileUrl(item.image || item.cover) : '',
          coverCls
        }
      })
      this.setData({ announcements })
      this.applyFeedFilter()
    }).catch(() => {
      this.setData({ announcements: [], filteredAnnouncements: [] })
    })
  },

  applyFeedFilter() {
    const key = this.data.activeFeedTab
    const all = this.data.announcements || []
    if (key === 'all') {
      this.setData({ filteredAnnouncements: all })
    } else {
      this.setData({ filteredAnnouncements: all.filter((a) => a.tag === key) })
    }
  },

  /* 切换下方横线页签 */
  onSwitchFeedTab(e) {
    const key = e.currentTarget.dataset.key
    const kind = e.currentTarget.dataset.kind
    const catId = e.currentTarget.dataset.catid
    if (key === this.data.activeFeedTab) return
    this.setData({
      activeFeedTab: key,
      activeFeedKind: kind
    })
    if (kind === 'news') {
      this.applyFeedFilter()
    } else if (catId) {
      this.loadCategoryServices(catId)
    }
  },

  loadCategoryServices(catId) {
    this.setData({ loadingServices: true })
    api.getServices(catId, this.data.communityName).then((res) => {
      const raw = Array.isArray(res && res.data) ? res.data : (Array.isArray(res) ? res : [])
      const list = raw
        .filter((s) => s.status === undefined || s.status === null || Number(s.status) === 1)
        .map((s) => {
          return {
            id: s.id,
            name: s.name || '养老服务',
            desc: s.description || '专业上门照护服务',
            providerName: s.providerName || '认证养老服务商',
            price: s.price != null ? ('¥' + s.price + (s.unit ? '/' + s.unit : '')) : '按需报价',
            // 服务商上传的服务照片，第一张即封面（无图时模板回退插画底图）
            cover: coverOfService(s.images)
          }
        })
      this.setData({ categoryServices: list, loadingServices: false })
    }).catch(() => {
      this.setData({ categoryServices: [], loadingServices: false })
    })
  },

  onTapServiceCard(e) {
    const id = e.currentTarget.dataset.id
    if (id) nav.open('/pages/service-detail/index?id=' + id)
  },

  onAnnouncementTap(e) {
    const id = e.currentTarget.dataset.id
    if (id) nav.open('/pages/announcement-detail/index?id=' + id)
  },

  /* 加载平台服务分类 */
  loadServiceCategories() {
    return api.getServiceCategories().then((res) => {
      const body = res || {}
      const list = Array.isArray(body.data) ? body.data : (Array.isArray(body) ? body : [])
      if (!list.length) return
      const serviceList = list.map((c) => ({
        id: String(c.id),
        name: c.name
      }))
      this.setData({ serviceList })
      this.rebuildFeedTabs(serviceList)
    }).catch(() => {})
  },

  /* 下拉刷新 */
  onRefresh() {
    if (this._refreshing) return
    this._refreshing = true
    this.setData({ refreshing: true })
    Promise.all([
      this.loadAnnouncements(),
      this.loadServiceCategories(),
      this.loadWeather()
    ]).catch(() => {}).then(() => {
      this.setData({ refreshing: false })
      this._refreshing = false
    })
  },

  /* 实时天气 */
  loadWeather() {
    return loadWeather().then((w) => {
      if (w && w.ok !== false && (w.temp || w.city)) {
        this._lastWeatherError = null
        this.setData({ weather: { city: w.city, icon: w.icon, temp: w.temp }, weatherFail: false })
        return true
      }
      this._lastWeatherError = (w && w.ok === false)
        ? w
        : { reason: 'UNKNOWN', tip: '定位失败，请稍后重试。', errMsg: '' }
      this.setData({ weatherFail: true })
      return false
    }).catch(() => {
      this._lastWeatherError = { reason: 'UNKNOWN', tip: '定位失败，请稍后重试。', errMsg: '' }
      this.setData({ weatherFail: true })
      return false
    })
  },

  async onTapWeather() {
    if (!this.data.weatherFail) return
    const err = this._lastWeatherError || {}
    if (err.reason === 'AUTH_DENIED') return this.showWeatherModal(err, true)
    if (err.reason === 'SYSTEM_DENIED' || err.reason === 'PRIVACY' || err.reason === 'DECLARE') {
      return this.showWeatherModal(err, false)
    }
    wx.showToast({ title: '定位中...', icon: 'none', duration: 800 })
    const ok = await this.loadWeather()
    if (!ok) {
      const last = this._lastWeatherError || {}
      this.showWeatherModal(last, last.reason === 'AUTH_DENIED')
    }
  },

  showWeatherModal(err, needSetting) {
    const tip = (err && err.tip) || '定位失败，请稍后重试。'
    const raw = (WEATHER_DEBUG && err && err.errMsg)
      ? ('\n\n[' + (err.reason || 'UNKNOWN') + '] ' + err.errMsg)
      : ''
    wx.showModal({
      title: '无法获取天气',
      content: tip + raw,
      confirmText: needSetting ? '去设置' : '知道了',
      showCancel: !!needSetting,
      success(res) {
        if (needSetting && res.confirm) wx.openSetting({})
      }
    })
  },

  /* ==================== 「我的社区」底部弹层（还原设计稿右屏） ==================== */
  onCommunityTap() {
    const decorate = (arr) => arr.map((c, i) => {
      const theme = BADGE_THEMES[i % BADGE_THEMES.length]
      return {
        id: c.id,
        name: c.name,
        district: c.district || '',
        address: c.address || '',
        fullText: c.name + (c.address ? (' · ' + c.address) : ''),
        badgeLabel: theme.label,
        badgeCls: theme.cls
      }
    })

    const curId = this.data.communityId
    this.setData({
      commSheetVisible: true,
      pendingCommunityId: curId ? String(curId) : ''
    })
    setTimeout(() => {
      this.setData({ commSheetOpen: true })
    }, 24)

    api.getCommunities().then((res) => {
      const raw = (res && res.data) || res || []
      const list = decorate(raw.length > 0 ? raw : SEED_COMMUNITIES)
      let selected = this.data.pendingCommunityId
      if (!selected && this.data.communityName) {
        const hit = list.find((x) => x.name === this.data.communityName)
        if (hit) selected = String(hit.id)
      }
      if (!selected && list.length) selected = String(list[0].id)
      this.setData({ communityList: list, pendingCommunityId: selected })
    }).catch(() => {
      const list = decorate(SEED_COMMUNITIES)
      this.setData({
        communityList: list,
        pendingCommunityId: this.data.pendingCommunityId || String(list[0].id)
      })
    })
  },

  closeCommSheet() {
    this.setData({ commSheetOpen: false })
    setTimeout(() => {
      this.setData({ commSheetVisible: false })
    }, 260)
  },

  onPickCommunityItem(e) {
    const id = String(e.currentTarget.dataset.id)
    this.setData({ pendingCommunityId: id })
  },

  goCommunityManage() {
    this.closeCommSheet()
    setTimeout(() => {
      nav.open('/pages/community/index')
    }, 120)
  },

  confirmCommunitySwitch() {
    const id = this.data.pendingCommunityId
    const picked = (this.data.communityList || []).find((c) => String(c.id) === String(id))
    if (!picked) {
      this.closeCommSheet()
      return
    }
    const userInfo = wx.getStorageSync('userInfo') || {}
    const isFamily = this.data.isFamily
    const targetElderly = wx.getStorageSync('targetElderly') || {}
    const userId = isFamily ? targetElderly.id : (userInfo.id || userInfo.userId)
    if (!userId) {
      wx.showToast({ title: isFamily ? '暂未绑定老人账号' : '请先登录', icon: 'none' })
      return
    }
    wx.showLoading({ title: '切换中...' })
    api.updateCommunity(userId, picked.id).then((res) => {
      wx.hideLoading()
      if (res && (res.code === 200 || res.code === 0 || res.success)) {
        if (isFamily) {
          targetElderly.communityId = picked.id
          targetElderly.communityName = picked.name
          targetElderly.communityDistrict = picked.district
          targetElderly.communityAddress = picked.address
          wx.setStorageSync('targetElderly', targetElderly)
        } else {
          wx.setStorageSync('userInfo', Object.assign({}, userInfo, {
            communityId: picked.id,
            communityName: picked.name,
            communityDistrict: picked.district,
            communityAddress: picked.address
          }))
        }
        this.setData({
          communityId: picked.id,
          communityName: picked.name
        })
        this.closeCommSheet()
        wx.showToast({ title: '已切换社区', icon: 'success' })
      } else {
        wx.showToast({ title: (res && res.message) || '切换失败', icon: 'none' })
      }
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '网络异常，请重试', icon: 'none' })
    })
  }
}))
