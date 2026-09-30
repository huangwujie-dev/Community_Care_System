const nav = require('../../utils/nav.js')
const api = require('../../utils/api.js')
const family = require('../../utils/family.js')

Page({
  data: {
    // 账号头像（登录时后端返回）；没有则用默认头像图标
    avatarUrl: '/images/default-avatar.png',
    userInfo: {
      name: '',
      phone: ''
    },
    // 家属账号(role 2)：不显示「我的紧急联系人」（该功能是老人 SOS 专用配置）
    isFamily: false,
    // 我的地址：当前所属小区（选择后服务预约优先展示可服务该小区的服务商）
    communityName: '',
    // 家人地址（仅家属端）：绑定老人当前所选小区
    familyCommunityName: ''
  },

  onLoad() {
    // 从本地存储读取登录用户信息
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo) {
      this.setData({
        avatarUrl: api.resolveFileUrl(userInfo.avatar) || '/images/default-avatar.png',
        userInfo: {
          name: userInfo.realName || '用户',
          phone: userInfo.phone || ''
        }
      })
    }
    this.applyUserInfo(userInfo)
    // 首帧即确定角色，避免菜单项先显示再被隐藏
    this.applyRole(userInfo)
  },

  // 返回本页即解锁导航，保证「返回后立刻点另一个菜单项」一定有效
  onShow() {
    nav.reset()
    this.applyUserInfo(wx.getStorageSync('userInfo'))
    this.applyRole(wx.getStorageSync('userInfo'))
    // 家属端：刷新「家人地址」（绑定老人当前所选小区）
    this.loadFamilyAddress()
  },

  /**
   * 家属端「家人地址」：解析绑定的老人 → 查其详情的 communityId → 匹配社区名
   * 优先用 targetElderly 缓存里的 communityName（社区页选择后回写），接口兜底
   */
  loadFamilyAddress() {
    if (!this.data.isFamily) return
    const cached = family.getCachedTargetElderly() || {}
    if (cached.communityName) {
      if (cached.communityName !== this.data.familyCommunityName) {
        this.setData({ familyCommunityName: cached.communityName })
      }
    }
    family.resolveTargetElderly().then((target) => {
      if (!target || !target.id) {
        this.setData({ familyCommunityName: '' })
        return
      }
      api.getUserDetail(target.id).then((r) => {
        const u = r.data || r || {}
        const cid = u.communityId
        if (!cid) {
          this.setData({ familyCommunityName: '' })
          return
        }
        api.getCommunities().then((rc) => {
          const list = rc.data || rc || []
          const hit = list.find((x) => String(x.id) === String(cid))
          this.setData({ familyCommunityName: (hit && hit.name) || '' })
        }).catch(() => {})
      }).catch(() => {})
    })
  },

  /** 同步本地缓存中的用户信息（含我的地址小区名） */
  applyUserInfo(userInfo) {
    if (!userInfo) return
    if ((userInfo.communityName || '') !== this.data.communityName) {
      this.setData({ communityName: userInfo.communityName || '' })
    }
  },

  /** 家属账号不显示「我的紧急联系人」 */
  applyRole(userInfo) {
    const isFamily = !!userInfo && Number(userInfo.role) === 2
    if (isFamily !== this.data.isFamily) {
      this.setData({ isFamily })
    }
  },

  goBack() {
    wx.navigateBack();
  },

  /** 点击头像：拍照上传 / 相册上传 */
  onTapAvatar() {
    wx.showActionSheet({
      itemList: ['拍照上传', '相册上传'],
      success: (res) => {
        const sourceType = res.tapIndex === 0 ? ['camera'] : ['album']
        this.chooseAndUploadAvatar(sourceType)
      }
    })
  },

  /** 选图（自动压缩）→ 上传 → 更新本地缓存与页面头像 */
  chooseAndUploadAvatar(sourceType) {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType,
      sizeType: ['compressed'],
      success: (res) => {
        const tempFile = res.tempFiles && res.tempFiles[0]
        if (!tempFile) return
        if (tempFile.size > 5 * 1024 * 1024) {
          wx.showToast({ title: '图片超过 5MB', icon: 'none' })
          return
        }
        wx.showLoading({ title: '上传中', mask: true })
        api.uploadAvatar(tempFile.tempFilePath).then((r) => {
          wx.hideLoading()
          if (r && r.code === 200 && r.data && r.data.avatar) {
            const rel = r.data.avatar
            // 本地缓存存相对路径；展示时拼接完整 URL
            const userInfo = wx.getStorageSync('userInfo') || {}
            userInfo.avatar = rel
            wx.setStorageSync('userInfo', userInfo)
            this.setData({ avatarUrl: api.resolveFileUrl(rel) })
            wx.showToast({ title: '头像已更新', icon: 'success' })
          } else {
            wx.showToast({ title: (r && r.message) || '上传失败', icon: 'none' })
          }
        }).catch((err) => {
          wx.hideLoading()
          // 区分网络失败与业务失败，给出可行动的提示
          const msg = (err && err.errMsg) || ''
          const tip = /:fail/i.test(msg)
            ? '网络连接失败，请检查Wi-Fi与服务器地址'
            : '上传失败，请重试'
          console.warn('[avatar] upload fail:', msg)
          wx.showToast({ title: tip, icon: 'none' })
        })
      }
    })
  },

  onNavigateToOrders() {
    nav.open('/pages/orders/index')
  },

  onNavigateToHealth() {
    nav.open('/pages/health/index')
  },

  onNavigateToFamily() {
    nav.open('/pages/family-bind/index')
  },

  onNavigateToEmergency() {
    nav.open('/pages/emergency-contacts/index')
  },

  /** 我的地址：选择所属小区 */
  onNavigateToAddress() {
    nav.open('/pages/community/index')
  },

  /** 设置：修改服务器地址（真机连不上后端时，输入电脑最新 IPv4） */
  onNavigateToSettings() {
    api.promptServerAddress().then((ip) => {
      if (!ip) {
        wx.showToast({ title: '连接失败，请检查 IP', icon: 'none' })
        return
      }
      wx.showToast({ title: '已连接 ' + ip, icon: 'success' })
    })
  },

  onLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 清除登录状态
          wx.clearStorageSync()
          wx.reLaunch({
            url: '/pages/login/index'
          })
        }
      }
    })
  }
})