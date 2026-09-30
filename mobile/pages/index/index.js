const api = require('../../utils/api.js')
const { resolveTargetElderly } = require('../../utils/family.js')
const nav = require('../../utils/nav.js')
const { loadWeather, locationDenied } = require('../../utils/weather.js')

// 公告类型 → 标签配色类名（通知-红 活动-绿 提醒-蓝）
const TAG_CLASS = { '通知': 'tag--notice', '活动': 'tag--activity', '提醒': 'tag--remind' }

Page({
  data: {
    userInfo: {
      name: '用户',
      greeting: '上午好',
      date: '2026年9月8日 星期二',
      weather: '24°C'
    },
    greeting: '上午好',
    dateText: '',
    communityName: '',
    // 问候卡片左侧头像（与我的页同源：DB 相对路径 → FILE_BASE_URL 拼接）
    avatarUrl: '/images/default-avatar.png',
    // 定位城市实时天气（定位/接口失败时显示占位并可点击重试）
    weather: { city: '', icon: '⛅', temp: '' },
    weatherFail: false,
    // 家属视角：隐藏 SOS，显示正在查看的老人
    isFamily: false,
    targetName: '',
    targetRelation: '',
    hasTarget: false,
    serviceList: [
      {
        id: 1,
        icon: '🍽',
        name: '助餐',
        desc: '营养配餐上门'
      },
      {
        id: 2,
        icon: '🛁',
        name: '助浴',
        desc: '专业洗浴护理'
      },
      {
        id: 3,
        icon: '🏥',
        name: '助医',
        desc: '就医陪诊服务'
      },
      {
        id: 4,
        icon: '🧹',
        name: '家政清洁',
        desc: '日常保洁打扫'
      }
    ],
    announcements: [],
    refreshing: false,
    // 老人账号快捷入口（4 项，图标放大与家属端一致）
    elderlyQuickServices: [
      { id: 'health', icon: '❤', name: '健康档案' },
      { id: 'family', icon: '👨‍👩‍👧', name: '亲属绑定' },
      { id: 'demand', icon: '✏', name: '发布需求' },
      { id: 'announcements', icon: '📢', name: '社区公告' }
    ],
    quickServices: [
      { id: 'health', icon: '❤', name: '健康档案' },
      { id: 'family', icon: '👨‍👩‍👧', name: '亲属绑定' },
      { id: 'demand', icon: '✏', name: '发布需求' },
      { id: 'announcements', icon: '📢', name: '社区公告' }
    ],
    // 家属账号：去掉「亲属绑定」（家属已完成绑定），保留「社区公告」，入口放大展示
    familyQuickServices: [
      { id: 'services', icon: '📋', name: '服务预约' },
      { id: 'orders', icon: '📦', name: '订单查询' },
      { id: 'health', icon: '❤', name: '健康档案' },
      { id: 'demand', icon: '✏', name: '发布需求' },
      { id: 'announcements', icon: '📢', name: '社区公告' }
    ]
  },

  onLoad() {
    // 更新问候语和日期
    this.updateGreetingAndDate()

    // 从本地存储读取登录用户信息
    const userInfo = wx.getStorageSync('userInfo')
    this.applyUserInfo(userInfo)

    // 【首帧同步】角色必须在 onLoad（首次渲染前）就定下来：
    // 底部 tabBar 切页用的是 reLaunch，页面会重建，
    // 若等 onShow 才判定角色，家属端首帧会先渲染出「一键 SOS」红按钮再隐藏（肉眼可见闪一下）
    this.applyRole(userInfo)

    this.loadAnnouncements()
    this.loadServiceCategories()
    this.loadWeather()
  },

  onShow() {
    // 返回本页即解锁导航，保证「返回后立刻点另一个卡片」一定有效
    nav.reset()
    // 每次显示时刷新问候语和日期，并同步社区信息与头像（我的页换头像后回来即刷新）
    this.updateGreetingAndDate()
    this.applyUserInfo(wx.getStorageSync('userInfo'))
    this.applyRole(wx.getStorageSync('userInfo'))
    // 家属账号：解析绑定的老人，供订单/健康/预约等页面共用
    resolveTargetElderly().then((t) => {
      if (t) {
        wx.setStorageSync('targetElderly', t)
        this.setData({ hasTarget: true, targetName: t.name, targetRelation: t.relation })
      } else {
        wx.removeStorageSync('targetElderly')
        this.setData({ hasTarget: false, targetName: '', targetRelation: '' })
      }
    })
    // 刷新公告（平台/服务商新发布的及时可见）；等转场结束再刷新
    nav.afterTransition(this, () => this.loadAnnouncements())
  },

  // 离开页面时取消待执行的刷新
  onHide() {
    nav.cancelTransition(this)
  },

  /**
   * 同步本地存储中的用户信息（姓名/社区/头像）到视图
   */
  applyUserInfo(userInfo) {
    if (!userInfo) return
    this.setData({
      'userInfo.name': userInfo.realName || '用户',
      communityName: userInfo.communityName || '',
      avatarUrl: api.resolveFileUrl(userInfo.avatar) || '/images/default-avatar.png'
    })
  },

  /**
   * 点击问候卡片头像：进入我的页（可拍照/相册更换头像，换完回来 onShow 自动刷新）
   */
  onTapAvatar() {
    wx.reLaunch({ url: '/pages/profile/index' })
  },

  /**
   * 按登录角色切换首页视图
   * 老人(role 1)：显示「一键 SOS」，快捷入口 6 项
   * 家属(role 2)：不显示 SOS（显示正在查看的老人），快捷入口 5 项
   * 注意：本方法同时被 onLoad 调用，用于保证首帧渲染即为最终形态，避免 SOS 按钮闪现
   */
  applyRole(userInfo) {
    const isFamily = !!userInfo && Number(userInfo.role) === 2
    this.setData({
      isFamily,
      quickServices: isFamily ? this.data.familyQuickServices : this.data.elderlyQuickServices
    })
  },

  /**
   * 根据当前时间更新问候语和日期
   */
  updateGreetingAndDate() {
    const now = new Date()
    const hour = now.getHours()
    let greeting = '上午好'
    if (hour >= 13 && hour < 18) {
      greeting = '下午好'
    } else if (hour >= 18 || hour < 5) {
      greeting = '晚上好'
    } else if (hour >= 5 && hour < 6) {
      greeting = '早上好'
    }

    const weekDays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
    const month = now.getMonth() + 1
    const day = now.getDate()
    const weekDay = weekDays[now.getDay()]
    const dateText = `${now.getFullYear()}年${month}月${day}日 ${weekDay}`

    this.setData({ greeting, dateText })
  },

  /* 加载社区公告（数据库已发布公告，按发布时间倒序） */
  loadAnnouncements() {
    return api.getAnnouncements().then(res => {
      // request 返回的是 R 结构体 {code, data}
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : [])
      const announcements = list.map(item => ({
        id: item.id,
        tag: item.type || '通知',
        tagClass: TAG_CLASS[item.type] || 'tag--notice',
        title: item.title || '',
        time: (item.publishTime || item.createTime || '').substring(0, 10)
      }))
      this.setData({ announcements })
    }).catch(() => {
      this.setData({ announcements: [] })
    })
  },

  /* 下滑刷新：重新拉取公告与服务分类（顺带刷天气），完成后收起刷新动画 */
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

  // 点击公告查看详情
  onAnnouncementTap(e) {
    const id = e.currentTarget.dataset.id
    if (id) nav.open('/pages/announcement-detail/index?id=' + id)
  },

  /* 加载平台服务分类（与后台维护的分类保持一致） */
  loadServiceCategories() {
    return api.getServiceCategories().then(res => {
      const body = res || {}
      const list = Array.isArray(body.data) ? body.data : (Array.isArray(body) ? body : [])
      if (!list.length) return
      const icons = { 1: '🍽', 2: '🛁', 3: '🏥', 4: '🧹', 5: '💊', 6: '🚶' }
      const fallbackIcons = ['🍽', '🛁', '🏥', '🧹', '💊']
      const descs = { 1: '营养配餐上门', 2: '专业洗浴护理', 3: '就医陪诊服务', 4: '日常保洁打扫', 5: '康复理疗照护', 6: '外出陪同代步出行' }
      const serviceList = list.map((c, i) => ({
        id: String(c.id),
        icon: icons[c.id] || fallbackIcons[i % fallbackIcons.length],
        name: c.name,
        desc: descs[c.id] || '查看该分类服务'
      }))
      this.setData({ serviceList })
    }).catch(() => {
      // 接口未就绪时保留默认分类卡片
    })
  },

  /* 加载定位城市实时天气（Open-Meteo + BigDataCloud 逆地理，失败标记可重试） */
  loadWeather() {
    return loadWeather().then(w => {
      if (w) this.setData({ weather: w, weatherFail: false })
      else this.setData({ weatherFail: true })
    })
  },

  /* 点击天气区：定位失败时重试；授权被拒时引导去设置页打开 */
  async onTapWeather() {
    if (!this.data.weatherFail) return
    const denied = await locationDenied()
    if (denied) {
      wx.showModal({
        title: '开启定位',
        content: '需要定位权限才能显示当地天气，请在设置中开启「位置信息」',
        confirmText: '去设置',
        success(res) {
          if (res.confirm) wx.openSetting({})
        }
      })
      return
    }
    wx.showToast({ title: '定位中...', icon: 'none', duration: 800 })
    this.loadWeather()
  },

  /* 点击导航栏小区：去「我的地址」选择小区（平台维护的支持服务的小区） */
  onCommunityTap() {
    nav.open('/pages/community/index')
  },

  // 一键 SOS 紧急求助
  onSOS() {
    nav.open('/pages/emergency/index')
  },

  // 快捷服务点击
  onQuickService(e) {
    const id = e.currentTarget.dataset.id
    const routes = {
      services: '/pages/services/index',
      orders: '/pages/orders/index',
      health: '/pages/health/index',
      family: '/pages/family-bind/index',
      demand: '/pages/service-demand/index',
      announcements: '/pages/announcements/index'
    }
    const url = routes[id]
    if (url) {
      nav.open(url)
    }
  },

  // 服务分类详情：带上分类ID，进入服务预约页后自动筛出该分类下已上架的服务
  onServiceDetail(e) {
    const id = e.currentTarget.dataset.id
    nav.open('/pages/services/index' + (id ? '?categoryId=' + id : ''))
  }
})
