// ⚠️ 本文件由 scripts/gen-tab-panes.cjs 从 pages/profile/index.js 自动生成，请勿直接修改。
// 需要调整页面逻辑/样式，请改源文件后重跑： node scripts/gen-tab-panes.cjs
const { toComponent } = require('../../../utils/tab-pane.js')
const nav = require('../../../utils/nav.js')
const api = require('../../../utils/api.js')
const family = require('../../../utils/family.js')

const safeArea = require('../../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

const tabs = require('../../../utils/tabs.js')

Component(toComponent({
  data: {
    statusBarHeight,
    safeBottom,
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
    // 详细地址（楼栋单元门牌）：在「我的地址」页保存
    detailAddress: '',
    // 家人地址（仅家属端）：绑定老人当前所选小区
    familyCommunityName: ''
  },

  /* 左右滑动切换底部 tab（左滑下一页 / 右滑上一页；竖向滚动不受影响） */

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
    if (cached.address && cached.address !== this.data.detailAddress) {
      this.setData({ detailAddress: cached.address })
    }
    family.resolveTargetElderly().then((target) => {
      if (!target || !target.id) {
        this.setData({ familyCommunityName: '', detailAddress: '' })
        return
      }
      api.getUserDetail(target.id).then((r) => {
        const u = r.data || r || {}
        if (u.address !== undefined && (u.address || '') !== this.data.detailAddress) {
          this.setData({ detailAddress: u.address || '' })
        }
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

  /** 同步本地缓存中的用户信息（昵称 + 我的地址小区名 + 详细地址） */
  applyUserInfo(userInfo) {
    if (!userInfo) return
    const patch = {}
    if ((userInfo.communityName || '') !== this.data.communityName) {
      patch.communityName = userInfo.communityName || ''
    }
    if (!this.data.isFamily) {
      const detail = userInfo.address || ''
      if (detail !== this.data.detailAddress) patch.detailAddress = detail
    }
    const name = userInfo.realName || '用户'
    if (name !== this.data.userInfo.name) {
      patch['userInfo.name'] = name
    }
    if (Object.keys(patch).length > 0) this.setData(patch)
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

  /**
   * 点击昵称：修改昵称
   * 落库（PUT /user/update）+ 同步本地缓存 → 首页问候语、健康档案姓名等所有读缓存处自动跟随
   */
  onTapName() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    if (!userInfo.id) {
      wx.showToast({ title: '登录状态异常，请重新登录', icon: 'none' })
      return
    }
    const current = this.data.userInfo.name || ''
    wx.showModal({
      title: '修改昵称',
      editable: true,
      placeholderText: '请输入新昵称（最多 12 个字）',
      // editable 模式下 content 作为输入框初始值；占位名「用户」不回填
      content: current === '用户' ? '' : current,
      success: (res) => {
        if (!res.confirm) return
        const name = String(res.content || '').trim()
        if (!name) {
          wx.showToast({ title: '昵称不能为空', icon: 'none' })
          return
        }
        if (name.length > 12) {
          wx.showToast({ title: '昵称最多 12 个字', icon: 'none' })
          return
        }
        if (name === current) {
          wx.showToast({ title: '昵称未修改', icon: 'none' })
          return
        }
        this.saveNickname(userInfo, name)
      }
    })
  },

  /** 昵称落库并同步本地缓存与视图 */
  saveNickname(userInfo, name) {
    wx.showLoading({ title: '保存中', mask: true })
    api.updateUser({ id: userInfo.id, realName: name }).then((r) => {
      wx.hideLoading()
      // 必须同时校验 data：后端更新 0 行时会返回 code!=200，data=false 也一律视为失败，
      // 否则会出现「提示已更新，但数据库没变」的假成功
      const okRes = r && (r.code === 200 || r.code === 0 || r.success) && r.data !== false
      if (!okRes) {
        const tip = r && r.code === 401 ? '登录已过期，请重新登录' : ((r && r.message) || '保存失败')
        wx.showToast({ title: tip, icon: 'none' })
        return
      }
      // 缓存里只改昵称，其余字段（token/头像/小区）原样保留
      const cached = wx.getStorageSync('userInfo') || {}
      cached.realName = name
      wx.setStorageSync('userInfo', cached)
      this.setData({ 'userInfo.name': name })
      wx.showToast({ title: '昵称已更新', icon: 'success' })
    }).catch((err) => {
      wx.hideLoading()
      const msg = (err && err.errMsg) || ''
      const tip = /:fail/i.test(msg)
        ? '网络连接失败，请检查Wi-Fi与服务器地址'
        : '保存失败，请重试'
      console.warn('[nickname] update fail:', msg)
      wx.showToast({ title: tip, icon: 'none' })
    })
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
    tabs.go('orders')
  },

  onNavigateToHealth() {
    tabs.go('health')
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

  /** 设置：底部弹层修改个人信息（昵称 / 手机号 / 身份证号） */
  onNavigateToSettings() {
    const sheet = this.selectComponent('#profileSheet')
    if (!sheet) {
      wx.showToast({ title: '页面未就绪，请重试', icon: 'none' })
      return
    }
    sheet.open()
  },

  /** 弹层保存成功：同步我的页展示的昵称与手机号 */
  onProfileSaved(e) {
    const d = (e && e.detail) || {}
    const patch = {}
    if (d.realName) patch['userInfo.name'] = d.realName
    if (d.phone) patch['userInfo.phone'] = d.phone
    if (Object.keys(patch).length) this.setData(patch)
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
}))