// ⚠️ 本文件由 scripts/gen-tab-panes.cjs 从 pages/health/index.js 自动生成，请勿直接修改。
// 需要调整页面逻辑/样式，请改源文件后重跑： node scripts/gen-tab-panes.cjs
const { toComponent } = require('../../../utils/tab-pane.js')
const api = require('../../../utils/api.js')
const { resolveTargetElderly } = require('../../../utils/family.js')
const nav = require('../../../utils/nav.js')

const safeArea = require('../../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

// 头像兜底图（用户未上传 / 图片加载失败时使用）
const DEFAULT_AVATAR = '/images/default-avatar.png'

const tabs = require('../../../utils/tabs.js')

Component(toComponent({
  data: {
    statusBarHeight,
    safeBottom,
    // 用户头像：接口返回的 avatar 优先，其次本地缓存，最后默认图
    avatarUrl: DEFAULT_AVATAR,
    userInfo: {
      name: '',
      age: '',
      gender: ''
    },
    isFamily: false,
    latestMetrics: {
      bloodPressure: '--/--',
      bloodSugar: '--',
      heartRate: '--'
    },
    healthRecords: []
  },

  /* 左右滑动切换底部 tab（左滑下一页 / 右滑上一页；竖向滚动不受影响） */

  onLoad() {
    // 首帧先用本地缓存里的头像（刚在「我的」页换过可立即回显），随后由接口结果覆盖为最新值
    this.applyLocalAvatar()
    this.loadHealthRecords()
  },

  onShow() {
    // 返回本页即解锁导航
    nav.reset()
    // 等转场结束再刷新，避免 setData 重建列表落在转场窗口内吞掉点击
    nav.afterTransition(this, () => this.loadHealthRecords())
  },

  // 离开页面时取消待执行的刷新
  onHide() {
    nav.cancelTransition(this)
  },

  loadHealthRecords() {
    // 老人看自己的档案；家属看绑定老人的档案（只读，不显示添加按钮）
    resolveTargetElderly().then((t) => {
      const userInfo = wx.getStorageSync('userInfo') || {}
      const isFamily = userInfo.role === 2
      const userId = t ? t.id : userInfo.id
      if (!userId) return
      this.setData({
        isFamily,
        'userInfo.name': (t && t.name) || userInfo.realName || '用户'
      })
      // 用身份证出生年月日计算年龄（第7-14位），第17位奇偶判性别
      api.getUserDetail(userId).then((r) => {
        const u = r.data || r || {}
        const parsed = this.parseIdCard(u.idCard)
        // 实时同步头像：老人取本人头像，家属取所绑定老人的头像（均来自后端 avatar 字段）
        const patch = { avatarUrl: this.resolveAvatar(u, isFamily) }
        if (parsed.age) patch['userInfo.age'] = parsed.age
        if (parsed.gender) patch['userInfo.gender'] = parsed.gender
        this.setData(patch)
      }).catch(() => {
        // 详情接口失败时退回本地缓存头像，避免头像位置空着
        this.setData({ avatarUrl: this.resolveAvatar(null, isFamily) })
      })
      api.getHealthRecords(userId).then(res => {
        const rawList = res.data || res || []
        // 同一天可能有多条：按记录时间「从近到远」排序；时间相同时后添加的排在前
        const sorted = rawList.slice().sort((a, b) => {
          const ta = this.normalizeTime(a.recordDate)
          const tb = this.normalizeTime(b.recordDate)
          if (ta !== tb) return ta > tb ? -1 : 1
          return Number(b.id || 0) - Number(a.id || 0)
        })
        const list = sorted.map(item => ({
          id: item.id,
          date: this.normalizeTime(item.recordDate) || '--',
          metrics: this.buildMetrics(item),
          note: item.notes || ''
        }))
        let latestMetrics = { bloodPressure: '--/--', bloodSugar: '--', heartRate: '--' }
        if (sorted.length > 0) {
          const latest = sorted[0]
          latestMetrics = {
            bloodPressure: latest.bloodPressure || '--/--',
            bloodSugar: latest.bloodSugar != null ? latest.bloodSugar : '--',
            heartRate: latest.heartRate != null ? latest.heartRate : '--'
          }
        }
        this.setData({ healthRecords: list, latestMetrics })
      }).catch(() => {
        this.setData({ healthRecords: [] })
      })
    })
  },

  /**
   * 首帧回显：直接读本地缓存里的头像。
   * 家属端显示的是「被照护老人」，不能用家属自己的头像占位，故跳过。
   */
  applyLocalAvatar() {
    const local = wx.getStorageSync('userInfo') || {}
    if (Number(local.role) === 2) return
    const url = api.resolveFileUrl(local.avatar)
    if (url && url !== this.data.avatarUrl) this.setData({ avatarUrl: url })
  },

  /**
   * 解析头像地址，优先级：接口返回的 avatar（家属场景即被照护老人）→ 本地缓存（仅本人）→ 默认头像
   */
  resolveAvatar(u, isFamily) {
    const fromServer = api.resolveFileUrl((u && u.avatar) || '')
    if (fromServer) return fromServer
    if (!isFamily) {
      const local = wx.getStorageSync('userInfo') || {}
      const fromLocal = api.resolveFileUrl(local.avatar)
      if (fromLocal) return fromLocal
    }
    return DEFAULT_AVATAR
  },

  /** 头像加载失败（服务器图片被删/网络异常）时回落默认头像，避免出现裂图 */
  onAvatarError() {
    if (this.data.avatarUrl !== DEFAULT_AVATAR) {
      this.setData({ avatarUrl: DEFAULT_AVATAR })
    }
  },

  // 从身份证号解析年龄与性别（支持 18 位；出生日期取第 7-14 位 YYYYMMDD）
  parseIdCard(idCard) {
    if (!idCard || String(idCard).length !== 18) return {}
    const s = String(idCard)
    const by = +s.slice(6, 10), bm = +s.slice(10, 12), bd = +s.slice(12, 14)
    if (!by || bm < 1 || bm > 12 || bd < 1 || bd > 31) return {}
    const now = new Date()
    let age = now.getFullYear() - by
    const m = now.getMonth() + 1, d = now.getDate()
    if (m < bm || (m === bm && d < bd)) age -= 1
    if (age < 0 || age > 150) return {}
    const genderDigit = +s.charAt(16)
    return { age: String(age), gender: genderDigit % 2 === 1 ? '男' : '女' }
  },

  /**
   * 统一成 "yyyy-MM-dd HH:mm"（精确到分钟，兼容后端带 T 的 ISO 串）。
   * 定长字符串的字典序即时间序，故比较与展示都直接用它。
   */
  normalizeTime(v) {
    return String(v || '').replace('T', ' ').slice(0, 16)
  },

  buildMetrics(item) {
    const parts = []
    if (item.bloodPressure) parts.push('血压 ' + item.bloodPressure)
    if (item.bloodSugar != null) parts.push('血糖 ' + item.bloodSugar)
    if (item.heartRate != null) parts.push('心率 ' + item.heartRate)
    return parts.join(' · ') || '无数据'
  },

  /** 添加记录：与编辑一致，走底部半屏弹层（open 不带 id 即新增模式） */
  onAddRecord() {
    const sheet = this.selectComponent('#recordSheet')
    // 弹层取不到时退回原整页表单，保证功能不会因为组件异常而丢失
    if (sheet) sheet.open()
    else nav.open('/pages/health-record-add/index')
  },

  /** 编辑已添加的记录：从底部弹出半屏弹层（家属只读，页面上不渲染该入口） */
  onEditRecord(e) {
    const ds = (e && e.currentTarget && e.currentTarget.dataset) || {}
    if (!ds.id) return
    const sheet = this.selectComponent('#recordSheet')
    // 弹层取不到时退回原整页表单，保证功能不会因为组件异常而丢失
    if (sheet) sheet.open(ds.id)
    else nav.open('/pages/health-record-add/index?id=' + ds.id)
  },

  /** 弹层保存成功：重新拉取列表（弹层自己会收起） */
  onRecordSaved() {
    this.loadHealthRecords()
  },

  goBack() {
    wx.navigateBack()
  }
}))
