// 我的社区页逻辑
const api = require('../../utils/api.js')

// 数据库种子数据兜底（当 /user/community/list 接口未就绪时使用）
const SEED_COMMUNITIES = [
  { id: 1, name: '阳光花园社区', district: '阳光片区', address: '阳光花园小区 1 号楼旁' },
  { id: 2, name: '幸福里社区', district: '幸福片区', address: '幸福里小区 3 号楼' },
  { id: 3, name: '和平社区', district: '和平片区', address: '和平路 18 号' }
]

Page({
  data: {
    currentCommunity: {},
    communityList: []
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo') || {}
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
    this.loadCommunities()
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

    const userInfo = wx.getStorageSync('userInfo') || {}
    const userId = userInfo.id || userInfo.userId
    if (!userId) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }

    wx.showLoading({ title: '更新中...' })
    api.updateCommunity(userId, community.id).then(res => {
      wx.hideLoading()
      if (res.code === 200 || res.code === 0 || res.success) {
        // 保存更新后的社区信息到本地
        const updated = Object.assign({}, userInfo, {
          communityId: community.id,
          communityName: community.name,
          communityDistrict: community.district,
          communityAddress: community.address
        })
        wx.setStorageSync('userInfo', updated)
        this.setData({
          currentCommunity: {
            id: community.id,
            name: community.name,
            district: community.district,
            address: community.address
          }
        })
        wx.showToast({ title: '已切换社区', icon: 'success' })
      } else {
        wx.showToast({ title: res.message || '切换失败', icon: 'none' })
      }
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '切换失败，请重试', icon: 'none' })
    })
  }
})
