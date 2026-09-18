// 服务预约页逻辑
const api = require('../../utils/api.js')

Page({
  data: {
    activeCategory: '',
    searchKeyword: '',
    categories: [
      { id: '', name: '全部' }
    ],
    serviceList: [],
    filteredServiceList: [],
    emptyText: '暂无相关服务',
    loading: false,
    refreshing: false,
    // 服务列表可用高度（px）。Skyline 下竖向 scroll-view 必须有明确高度，
    // 拿不到测量值时留空，由 wxss 的 calc 兜底
    listHeight: 0
  },

  onLoad(options) {
    // 支持从首页分类入口带分类进入；支持家属代叫服务：携带 elderlyUserId 时记录下来用于下单
    this.elderlyUserId = options.elderlyUserId || ''
    const initCategory = options.categoryId ? String(options.categoryId) : ''
    // 首次进入由 onLoad 加载，避免 onShow 立即重复请求一次
    this.loaded = false
    this.loadCategories()
    this.loadServices().then(() => {
      this.loaded = true
      if (initCategory) {
        this.setData({ activeCategory: initCategory }, () => this.filterServices())
      }
    })
  },

  onReady() {
    // 首屏渲染完成后按真实视口校正列表高度（兼容各机型安全区差异）
    this.calcListHeight()
  },

  /* 计算服务列表可用高度：视口高度 - 列表顶部偏移 - 底部 tabBar */
  calcListHeight() {
    try {
      if (typeof wx.createSelectorQuery !== 'function') return
      const info = typeof wx.getWindowInfo === 'function'
        ? wx.getWindowInfo()
        : (typeof wx.getSystemInfoSync === 'function' ? wx.getSystemInfoSync() : null)
      if (!info || !info.windowHeight) return
      const windowHeight = info.windowHeight
      const windowWidth = info.windowWidth || 375
      const rpx2px = windowWidth / 750
      const safeBottom = info.safeArea ? Math.max(0, (info.screenHeight || 0) - info.safeArea.bottom) : 0
      // 底部 tabBar：内容约 140rpx + 底部安全区（见 components/tab-bar/tab-bar.wxss）
      const tabBarHeight = 140 * rpx2px + safeBottom
      wx.createSelectorQuery()
        .select('.service-list')
        .boundingClientRect(rect => {
          if (!rect || !rect.top) return
          const height = Math.round(windowHeight - rect.top - tabBarHeight)
          // 只在结果合理时采用，异常值继续沿用 wxss 兜底高度
          if (height > 200 && height < windowHeight) {
            this.setData({ listHeight: height })
          }
        })
        .exec()
    } catch (e) {
      // 忽略：wxss 里的 calc 高度已是可用兜底
    }
  },

  onShow() {
    // 返回页面时刷新列表：平台运营审核通过后，回到本页能立即看到最新上架结果
    if (!this.loaded) return
    this.loadServices()
  },

  /* 下拉刷新 */
  onRefresh() {
    this.setData({ refreshing: true })
    this.loadServices().then(() => this.setData({ refreshing: false }))
  },

  /* 加载服务分类 */
  loadCategories() {
    return api.getServiceCategories().then(res => {
      const body = res || {}
      const list = Array.isArray(body.data) ? body.data : (Array.isArray(body) ? body : [])
      const categories = [{ id: '', name: '全部' }].concat(
        list.map(c => ({ id: String(c.id), name: c.name }))
      )
      this.setData({ categories })
    }).catch(() => {
      // 接口未就绪时仅保留"全部"
    })
  },

  /* 加载服务项：接口只返回"平台审核通过 + 已上架 + 服务商正常"的数据 */
  loadServices() {
    this.setData({ loading: true })
    return api.getServices().then(res => {
      const body = res || {}
      const list = Array.isArray(body.data) ? body.data : (Array.isArray(body) ? body : [])
      const serviceList = list.map(item => ({
        id: String(item.id),
        itemId: item.itemId,
        // 分类ID用于前端按分类筛选，后端 listOnShelf 已联表返回
        categoryId: item.categoryId != null ? String(item.categoryId) : '',
        name: item.name || '未命名服务',
        description: item.description || '',
        providerName: item.providerName || '',
        unit: item.unit || '次',
        status: item.status,
        price: item.price != null ? ('¥' + item.price + '/' + (item.unit || '次')) : '面议'
      }))
      this.setData({ serviceList, loading: false }, () => {
        this.filterServices()
      })
    }).catch(() => {
      this.setData({ loading: false })
      wx.showToast({ title: '加载服务失败', icon: 'none' })
    })
  },

  /* 切换分类 */
  switchCategory(e) {
    const id = e.currentTarget.dataset.id || ''
    this.setData({ activeCategory: id }, () => {
      this.filterServices()
    })
  },

  /* 搜索输入 */
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value }, () => {
      this.filterServices()
    })
  },

  /* 搜索确认 */
  onSearchConfirm(e) {
    const kw = (e && e.detail && e.detail.value) || this.data.searchKeyword
    this.setData({ searchKeyword: kw }, () => {
      this.filterServices()
    })
  },

  /* 筛选服务（分类 + 关键词均为前端筛选） */
  filterServices() {
    const { activeCategory, searchKeyword, serviceList, loading } = this.data
    let list = serviceList

    if (activeCategory) {
      list = list.filter(item => item.categoryId === String(activeCategory))
    }

    const keyword = (searchKeyword || '').trim().toLowerCase()
    if (keyword) {
      list = list.filter(
        item =>
          (item.name || '').toLowerCase().includes(keyword) ||
          (item.description || '').toLowerCase().includes(keyword)
      )
    }

    // 空态文案：区分"加载中 / 平台整体还没有上架服务 / 该分类没有 / 搜索无结果"
    let emptyText = ''
    if (list.length === 0) {
      if (loading) {
        emptyText = '加载中...'
      } else if (serviceList.length === 0) {
        emptyText = '暂无已上架的服务，稍后再来看看'
      } else if (keyword) {
        emptyText = '没有找到与「' + (searchKeyword || '').trim() + '」相关的服务'
      } else if (activeCategory) {
        emptyText = '该分类下暂无已上架的服务'
      } else {
        emptyText = '暂无相关服务'
      }
    }

    this.setData({ filteredServiceList: list, emptyText })
  },

  /* 跳转服务详情 */
  goToDetail(e) {
    const id = e.currentTarget.dataset.id
    const url = '/pages/service-detail/index?id=' + id +
      (this.elderlyUserId ? '&elderlyUserId=' + this.elderlyUserId : '')
    wx.navigateTo({ url })
  },

  /* 发布需求 */
  goToDemand() {
    const url = '/pages/service-demand/index' +
      (this.elderlyUserId ? '?elderlyUserId=' + this.elderlyUserId : '')
    wx.navigateTo({ url })
  }
})
