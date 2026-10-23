// 我的地址页逻辑（老人端=自己的地址；家属端=「家人地址」，管理绑定老人的地址）
const api = require('../../utils/api.js')
const family = require('../../utils/family.js')

// 数据库种子数据兜底（当 /user/community/list 接口未就绪时使用）
const SEED_COMMUNITIES = [
  { id: 1, name: '阳光花园社区', district: '阳光片区', address: '阳光花园小区 1 号楼旁' },
  { id: 2, name: '幸福里社区', district: '幸福片区', address: '幸福里小区 3 号楼' },
  { id: 3, name: '和平社区', district: '和平片区', address: '和平路 18 号' }
]

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    safeBottom,
    currentCommunity: {},
    communityList: [],
    // 自助添加小区的输入值
    newCommunityName: '',
    // 详细地址（楼栋单元门牌）：保存到 care_user.address，预约服务时默认带出
    detailAddress: '',
    addressSaving: false,
    // 家属端=家人地址模式：选择后更新的是绑定老人的社区
    isFamily: false
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const isFamily = Number(userInfo.role) === 2
    this.setData({ isFamily })
    if (isFamily) {
      // 家人地址：显示绑定老人当前所选社区
      this.initFamilyCurrent()
    } else {
      // 从登录信息中还原当前社区
      let current = {}
      if (userInfo.communityId) {
        current = {
          id: userInfo.communityId,
          name: userInfo.communityName || '',
          district: userInfo.communityDistrict || '',
          address: userInfo.communityAddress || ''
        }
      }
      this.setData({ currentCommunity: current })
    }
    this.loadCommunities()
    this.loadDetailAddress()
  },

  /**
   * 读取已保存的详细地址
   * 老人读自己的 care_user.address；家属读绑定老人的（家人地址）。
   * 本地缓存优先（秒开），接口兜底（老缓存没有 address 字段）。
   */
  loadDetailAddress() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    if (!this.data.isFamily) {
      if (userInfo.address) this.setData({ detailAddress: userInfo.address })
      const uid = userInfo.id || userInfo.userId
      if (!uid) return
      api.getUserDetail(uid).then((r) => {
        const u = (r && r.data) || r || {}
        if (u.address && u.address !== this.data.detailAddress) {
          this.setData({ detailAddress: u.address })
          wx.setStorageSync('userInfo', Object.assign({}, userInfo, { address: u.address }))
        }
      }).catch(() => {})
      return
    }
    // 家属端：家人地址
    const cached = family.getCachedTargetElderly() || {}
    if (cached.address) this.setData({ detailAddress: cached.address })
    family.resolveTargetElderly().then((target) => {
      if (!target || !target.id) return
      api.getUserDetail(target.id).then((r) => {
        const u = (r && r.data) || r || {}
        if (u.address) this.setData({ detailAddress: u.address })
      }).catch(() => {})
    }).catch(() => {})
  },

  /** 详细地址输入 */
  onAddressInput(e) {
    this.setData({ detailAddress: e.detail.value || '' })
  },

  /** 保存详细地址：老人存自己，家属存绑定老人 */
  onSaveAddress() {
    if (this.data.addressSaving) return
    const address = (this.data.detailAddress || '').trim()
    if (!address) {
      wx.showToast({ title: '请输入详细地址', icon: 'none' })
      return
    }
    const userInfo = wx.getStorageSync('userInfo') || {}
    const isFamily = this.data.isFamily
    const save = (targetId) => {
      if (isFamily && !targetId) {
        wx.showToast({ title: '未绑定老人，无法保存', icon: 'none' })
        return
      }
      this.setData({ addressSaving: true })
      api.updateAddress(address, isFamily ? targetId : null).then((res) => {
        this.setData({ addressSaving: false })
        if (res.code === 200 || res.code === 0 || res.success) {
          this.setData({ detailAddress: address })
          if (isFamily) {
            const t = wx.getStorageSync('targetElderly') || {}
            t.address = address
            wx.setStorageSync('targetElderly', t)
          } else {
            wx.setStorageSync('userInfo', Object.assign({}, userInfo, { address }))
          }
          wx.showToast({ title: '已保存', icon: 'success' })
        } else {
          wx.showToast({ title: res.message || '保存失败', icon: 'none' })
        }
      }).catch(() => {
        this.setData({ addressSaving: false })
        wx.showToast({ title: '保存失败，请重试', icon: 'none' })
      })
    }
    if (!isFamily) {
      save(null)
      return
    }
    // 家属：绑定老人 id 可能还没解析完，这里再解析一次
    family.resolveTargetElderly().then((t) => save(this._targetUserId || (t && t.id))).catch(() => save(this._targetUserId))
  },

  /** 家属端：解析绑定老人 → 查其 communityId → 匹配社区名 */
  initFamilyCurrent() {
    family.resolveTargetElderly().then((target) => {
      if (!target || !target.id) {
        this.setData({ currentCommunity: {} })
        return
      }
      this._targetUserId = target.id
      // 优先用缓存（我的页/上次选择回写）
      const cached = family.getCachedTargetElderly() || {}
      if (cached.communityId) {
        this.setData({
          currentCommunity: {
            id: cached.communityId,
            name: cached.communityName || '',
            district: cached.communityDistrict || '',
            address: cached.communityAddress || ''
          }
        })
      }
      // 接口兜底：查老人详情的 communityId 再匹配社区名
      api.getUserDetail(target.id).then((r) => {
        const u = r.data || r || {}
        const cid = u.communityId
        if (!cid) return
        api.getCommunities().then((rc) => {
          const list = rc.data || rc || []
          const hit = list.find((x) => String(x.id) === String(cid)) || {}
          this.setData({
            currentCommunity: {
              id: cid,
              name: hit.name || cached.communityName || '',
              district: hit.district || '',
              address: hit.address || ''
            }
          })
        }).catch(() => {})
      }).catch(() => {})
    })
  },

  /* 加载社区列表 */
  loadCommunities() {
    api.getCommunities().then(res => {
      const list = (res.data || res || [])
      if (list.length > 0) {
        this.setData({ communityList: list })
      } else {
        // 接口返回空，使用兜底数据
        this.setData({ communityList: SEED_COMMUNITIES })
      }
    }).catch(() => {
      // 接口未就绪，使用兜底数据
      this.setData({ communityList: SEED_COMMUNITIES })
    })
  },

  /* 选择社区 */
  onSelectCommunity(e) {
    const id = e.currentTarget.dataset.id
    const community = this.data.communityList.find(c => String(c.id) === String(id))
    if (!community) return
    this.applyCommunity(community, '已切换社区')
  },

  /* 添加小区输入 */
  onAddInput(e) {
    this.setData({ newCommunityName: e.detail.value || '' })
  },

  /* 自助添加小区：列表里没有自己小区时输入名称添加，成功后自动选中 */
  onAddCommunity() {
    const name = (this.data.newCommunityName || '').trim()
    if (!name) {
      wx.showToast({ title: '请输入小区名称', icon: 'none' })
      return
    }
    wx.showLoading({ title: '添加中...' })
    api.addCommunity(name).then(res => {
      wx.hideLoading()
      const community = res && res.data
      if (res.code === 200 && community && community.id) {
        // 刷新列表（新小区会出现在可选列表里）并自动选为我的地址
        this.setData({ newCommunityName: '' })
        this.loadCommunities()
        this.applyCommunity(community, '已添加并选中')
      } else {
        wx.showToast({ title: (res && res.message) || '添加失败', icon: 'none' })
      }
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '添加失败，请重试', icon: 'none' })
    })
  },

  /**
   * 把社区设为地址：落库 + 写本地缓存 + 更新当前卡片
   * 老人端更新自己的社区；家属端（家人地址）更新绑定老人的社区
   */
  applyCommunity(community, successText) {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const isFamily = this.data.isFamily
    const userId = isFamily ? this._targetUserId : (userInfo.id || userInfo.userId)
    if (!userId) {
      wx.showToast({ title: isFamily ? '未绑定老人，无法设置' : '请先登录', icon: 'none' })
      return
    }

    wx.showLoading({ title: '更新中...' })
    api.updateCommunity(userId, community.id).then(res => {
      wx.hideLoading()
      if (res.code === 200 || res.code === 0 || res.success) {
        if (isFamily) {
          // 家人地址：写回 targetElderly 缓存（我的页「家人地址」据此显示）
          const t = wx.getStorageSync('targetElderly') || {}
          t.communityId = community.id
          t.communityName = community.name
          t.communityDistrict = community.district
          t.communityAddress = community.address
          wx.setStorageSync('targetElderly', t)
        } else {
          // 我的地址：保存更新后的社区信息到本地登录缓存
          const updated = Object.assign({}, userInfo, {
            communityId: community.id,
            communityName: community.name,
            communityDistrict: community.district,
            communityAddress: community.address
          })
          wx.setStorageSync('userInfo', updated)
        }
        this.setData({
          currentCommunity: {
            id: community.id,
            name: community.name,
            district: community.district,
            address: community.address
          }
        })
        wx.showToast({ title: successText || '已切换社区', icon: 'success' })
      } else {
        wx.showToast({ title: res.message || '切换失败', icon: 'none' })
      }
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '切换失败，请重试', icon: 'none' })
    })
  }
})
