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
    loading: false
  },

  onLoad(options) {
    // 支持家属代叫服务：携带 elderlyUserId 时记录下来用于下单
    this.elderlyUserId = options.elderlyUserId || ''
    this.loadCategories()
    this.loadServices()
  },

  onShow() {
    // 返回页面时刷新列表
  },

  /* 加载服务分类 */
  loadCategories() {
    api.getServiceCategories().then(res => {
      const list = (res.data || res || [])
      const categories = [{ id: '', name: '全部' }].concat(list.map(c => ({ id: String(c.id), name: c.name })))
      this.setData({ categories })
    }).catch(() => {
      // 接口未就绪时仅保留"全部"
    })
  },

  /* 加载服务项 */
  loadServices() {
    this.setData({ loading: true })
    api.getServices().then(res => {
      const list = (res.data || res || [])
      const serviceList = list.map(item => ({
        id: String(item.id),
        categoryId: String(item.categoryId || ''),
        name: item.name,
        description: item.description || '',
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
    const id = e.currentTarget.dataset.id
    this.setData({ activeCategory: id })
    this.filterServices()
  },

  /* 搜索输入 */
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value })
    this.filterServices()
  },

  /* 搜索确认 */
  onSearchConfirm() {
    this.filterServices()
  },

  /* 筛选服务 */
  filterServices() {
    const { activeCategory, searchKeyword, serviceList } = this.data
    let list = serviceList

    if (activeCategory) {
      list = list.filter(item => item.categoryId === activeCategory)
    }

    if (searchKeyword.trim()) {
      const keyword = searchKeyword.trim().toLowerCase()
      list = list.filter(
        item =>
          (item.name || '').toLowerCase().includes(keyword) ||
          (item.description || '').toLowerCase().includes(keyword)
      )
    }

    this.setData({ filteredServiceList: list })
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
