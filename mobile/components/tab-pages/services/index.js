// ⚠️ 本文件由 scripts/gen-tab-panes.cjs 从 pages/services/index.js 自动生成，请勿直接修改。
// 需要调整页面逻辑/样式，请改源文件后重跑： node scripts/gen-tab-panes.cjs
const { toComponent } = require('../../../utils/tab-pane.js')
// 服务预约页逻辑
const api = require('../../../utils/api.js')
const nav = require('../../../utils/nav.js')

/**
 * 从服务照片 JSON 字符串中取第一张相对路径并拼成完整 URL（作卡片封面）
 * images 形如 '["/upload/service/2026/09/x.jpg"]'；空/解析失败返回 ''（前端回退 emoji 图标）
 */
function coverOf(imagesJson) {
  if (!imagesJson) return ''
  try {
    const arr = JSON.parse(imagesJson)
    if (Array.isArray(arr) && arr.length > 0 && typeof arr[0] === 'string') {
      return api.resolveFileUrl(arr[0])
    }
  } catch (e) { /* 脏数据按无封面处理 */ }
  return ''
}

const tabs = require('../../../utils/tabs.js')

Component(toComponent({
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
    // 我的小区暂无任何服务商覆盖时置 true（列表顶部显示黄色提示横幅）
    noCommunityService: false,
    // 服务列表可用高度（px）。Skyline 下竖向 scroll-view 必须有明确高度，
    // 拿不到测量值时留空，由 wxss 的 calc 兜底
    listHeight: 0
  },

  /* 左右滑动切换底部 tab（左滑下一页 / 右滑上一页；竖向滚动不受影响） */

  onLoad(options) {
    // 支持从首页分类入口带分类进入；支持家属代叫服务：携带 elderlyUserId 时记录下来用于下单
    this.elderlyUserId = options.elderlyUserId || ''
    const initCategory = options.categoryId ? String(options.categoryId) : ''
    // 我的地址小区：拉取列表时传给后端，可服务该小区的服务商排最前（优先显示附近服务）
    this.myCommunityName = (wx.getStorageSync('userInfo') || {}).communityName || ''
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
    // 返回本页即解锁导航，保证「返回后立刻点另一个卡片」一定有效
    nav.reset()
    // 返回页面时刷新列表：平台运营审核通过后，回到本页能立即看到最新上架结果。
    // 但必须等 navigateBack 的转场动画（约 300ms）结束再刷新——否则 setData 重建
    // 列表正好落在转场窗口内，用户此刻的点击会连同被替换的节点一起被吞掉
    if (!this.loaded) return
    // 我的地址可能刚改过（community 页选择后返回），同步最新小区再刷新
    const communityName = (wx.getStorageSync('userInfo') || {}).communityName || ''
    this.myCommunityName = communityName
    nav.afterTransition(this, () => this.loadServices(true))
  },

  // 离开页面时取消待执行的刷新
  onHide() {
    nav.cancelTransition(this)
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

  /* 加载服务项：接口只返回"平台审核通过 + 已上架 + 服务商正常"的数据
     silent=true：返回页面时的静默刷新——不闪加载态；内容没变则不 setData */
  loadServices(silent) {
    if (!silent) this.setData({ loading: true })
    return api.getServices(null, this.myCommunityName).then(res => {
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
        // 真实销量：该服务商该服务项下未取消的工单数（后端 listOnShelf 直接统计）
        salesCount: item.salesCount != null ? Number(item.salesCount) : 0,
        price: item.price != null ? ('¥' + item.price + '/' + (item.unit || '次')) : '面议',
        // 该服务商是否可服务我的小区（后端传了 communityName 才有值）
        nearby: item.nearby != null ? Number(item.nearby) : 0,
        // 服务照片：images 为相对路径 JSON 数组字符串，取第一张作封面；无图回退 emoji 图标
        cover: coverOf(item.images)
      }))
      // 我的小区没有任何服务商可服务 → 顶部提示「暂无服务内容，请等待后续扩张」
      const noCommunityService = !!this.myCommunityName && serviceList.length > 0 && !serviceList.some(it => it.nearby === 1)
      // 静默刷新且内容完全一致 → 不 setData。没有 setData 就没有节点重建，
      // 返回瞬间的点击不会被「消失的节点」吃掉
      // 签名纳入 noCommunityService：否则「换到无服务商的社区」时服务项本身没变，
      // 会被静默刷新的「内容未变则跳过」挡掉，列表不会清空
      const signature = serviceList.map(it => it.id + ':' + it.price + ':' + it.salesCount).join('|') +
        '#' + (noCommunityService ? 1 : 0)
      if (silent && this._listSignature === signature) return
      this._listSignature = signature
      this.setData({ serviceList, noCommunityService, loading: false }, () => {
        this.filterServices()
      })
    }).catch(() => {
      if (silent) return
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
    const { activeCategory, searchKeyword, serviceList, loading, noCommunityService } = this.data

    // 我的小区没有任何服务商可服务 → 一条服务都不展示（避免用户点到无法履约的服务）。
    // 顶部已有 community-notice 横幅说明原因，故不再重复出空态
    if (noCommunityService) {
      this.setData({ filteredServiceList: [], emptyText: '' })
      return
    }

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
    nav.open(url)
  },

  /* 发布需求 */
  goToDemand() {
    const url = '/pages/service-demand/index' +
      (this.elderlyUserId ? '?elderlyUserId=' + this.elderlyUserId : '')
    nav.open(url)
  }
}))
