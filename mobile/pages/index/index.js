const api = require('../../utils/api.js')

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
    quickServices: [
      { id: 'services', icon: '📋', name: '服务预约' },
      { id: 'orders', icon: '📦', name: '订单查询' },
      { id: 'health', icon: '❤', name: '健康档案' },
      { id: 'family', icon: '👨‍👩‍👧', name: '亲属绑定' },
      { id: 'demand', icon: '✏', name: '发布需求' },
      { id: 'community', icon: '🏘', name: '我的社区' }
    ]
  },

  onLoad() {
    // 更新问候语和日期
    this.updateGreetingAndDate()

    // 从本地存储读取登录用户信息
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo) {
      this.setData({
        'userInfo.name': userInfo.realName || '用户',
        communityName: userInfo.communityName || ''
      })
    }

    this.loadAnnouncements()
    this.loadServiceCategories()
  },

  onShow() {
    // 每次显示时刷新问候语和日期，并同步社区信息
    this.updateGreetingAndDate()
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo) {
      this.setData({
        'userInfo.name': userInfo.realName || '用户',
        communityName: userInfo.communityName || ''
      })
    }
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

  /* 加载社区公告 */
  loadAnnouncements() {
    api.getNotices().then(res => {
      const list = (res.data || res || [])
      if (list.length > 0) {
        const announcements = list.slice(0, 5).map(item => ({
          id: item.id,
          tag: item.type || '通知',
          title: item.title || item.content || '',
          time: (item.publishTime || item.createTime || '').substring(0, 10)
        }))
        this.setData({ announcements })
      } else {
        this.setData({ announcements: this.getFallbackAnnouncements() })
      }
    }).catch(() => {
      // 接口未就绪时保留默认公告
      this.setData({ announcements: this.getFallbackAnnouncements() })
    })
  },

  /* 加载平台服务分类（与后台维护的分类保持一致） */
  loadServiceCategories() {
    api.getServiceCategories().then(res => {
      const body = res || {}
      const list = Array.isArray(body.data) ? body.data : (Array.isArray(body) ? body : [])
      if (!list.length) return
      const icons = { 1: '🍽', 2: '🛁', 3: '🏥', 4: '🧹', 5: '💊', 6: '🩺' }
      const fallbackIcons = ['🍽', '🛁', '🏥', '🧹', '💊']
      const descs = { 1: '营养配餐上门', 2: '专业洗浴护理', 3: '就医陪诊服务', 4: '日常保洁打扫', 5: '康复理疗照护' }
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

  getFallbackAnnouncements() {
    return [
      {
        id: 1,
        tag: '通知',
        title: '社区老年活动中心本周五举办健康讲座',
        time: '2026-09-06'
      },
      {
        id: 2,
        tag: '活动',
        title: '重阳节文艺汇演报名开始，欢迎踊跃参加',
        time: '2026-09-05'
      },
      {
        id: 3,
        tag: '提醒',
        title: '本月社区免费体检将于9月15日开始',
        time: '2026-09-04'
      }
    ]
  },

  // 一键 SOS 紧急求助
  onSOS() {
    wx.navigateTo({
      url: '/pages/emergency/index'
    })
  },

  // 快捷服务点击
  onQuickService(e) {
    const id = e.currentTarget.dataset.id
    const routes = {
      services: '/pages/services/index',
      orders: '/pages/orders/index',
      health: '/pages/health/index',
      family: '/pages/family-home/index',
      demand: '/pages/service-demand/index',
      community: '/pages/community/index'
    }
    const url = routes[id]
    if (url) {
      wx.navigateTo({ url })
    }
  },

  // 服务分类详情：带上分类ID，进入服务预约页后自动筛出该分类下已上架的服务
  onServiceDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({
      url: '/pages/services/index' + (id ? '?categoryId=' + id : '')
    })
  }
})
