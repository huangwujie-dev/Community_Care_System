const api = require('../../utils/api')
const nav = require('../../utils/nav.js')

// 与本人的关系候选（与「亲属绑定」保持一致的可选值）
const RELATIONS = ['子女', '配偶', '孙子女', '兄弟姐妹', '朋友', '邻居', '其他']

const safeArea = require('../../utils/safe-area.js')
// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内样式
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

Page({
  data: {
    statusBarHeight,
    safeBottom,
    relations: RELATIONS,
    contacts: [],
    loading: false,
    refreshing: false,
    submitting: false,
    // 编辑中的联系人 id，空串表示当前是「新增」
    editingId: '',
    form: {
      name: '',
      relation: '子女',
      phone: ''
    }
  },

  onLoad() {
    this.loadContacts()
  },

  onShow() {
    // 返回本页即解锁导航
    nav.reset()
    // 从其他页面返回（如 SOS 页跳转过来）时刷新列表；等转场结束再刷新
    if (this._loaded) nav.afterTransition(this, () => this.loadContacts())
    this._loaded = true
  },

  // 离开页面时取消待执行的刷新
  onHide() {
    nav.cancelTransition(this)
  },

  /* 读取当前用户 id */
  getUserId() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    return userInfo.id || userInfo.userId
  },

  /* 查询已绑定的紧急联系人；done 为可选完成回调（下拉刷新用） */
  loadContacts(done) {
    const userId = this.getUserId()
    if (!userId) {
      this.setData({ contacts: [] })
      if (done) done()
      return
    }
    this.setData({ loading: true })
    api.getEmergencyContacts(userId).then((res) => {
      const list = (res.data || res || [])
      const contacts = (Array.isArray(list) ? list : []).map((c) => ({
        id: String(c.id),
        name: c.name || '紧急联系人',
        avatar: (c.name || '紧').charAt(0),
        phone: c.phone || '',
        relation: c.relation || '亲属',
        shortPhone: c.phone && c.phone.length === 11
          ? c.phone.slice(0, 3) + '****' + c.phone.slice(7)
          : (c.phone || '')
      }))
      this.setData({ contacts, loading: false })
      if (done) done()
    }).catch(() => {
      this.setData({ contacts: [], loading: false })
      if (done) done()
    })
  },

  /* 下拉刷新 */
  onRefresh() {
    this.setData({ refreshing: true })
    this.loadContacts(() => this.setData({ refreshing: false }))
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field
    // type="number" 的输入框 detail.value 可能是数字类型，统一转字符串
    const v = e.detail.value == null ? '' : String(e.detail.value)
    this.setData({ ['form.' + field]: v })
  },

  onRelationChange(e) {
    this.setData({ 'form.relation': RELATIONS[Number(e.detail.value)] })
  },

  /* 点击「修改」：把该联系人回填到表单，按钮变为「保存修改」 */
  onEdit(e) {
    const id = String(e.currentTarget.dataset.id)
    const item = this.data.contacts.find((c) => c.id === id)
    if (!item) return
    this.setData({
      editingId: id,
      form: {
        name: item.name,
        relation: RELATIONS.indexOf(item.relation) >= 0 ? item.relation : '其他',
        phone: item.phone
      }
    })
  },

  /* 取消编辑，回到新增状态 */
  onCancelEdit() {
    this.setData({
      editingId: '',
      form: { name: '', relation: '子女', phone: '' }
    })
  },

  /* 拨号 */
  onCall(e) {
    const phone = e.currentTarget.dataset.phone
    if (!phone) {
      wx.showToast({ title: '该联系人没有手机号', icon: 'none' })
      return
    }
    wx.makePhoneCall({ phoneNumber: String(phone) })
  },

  /* 新增 / 保存修改 */
  onSubmit() {
    if (this.data.submitting) return
    const userId = this.getUserId()
    if (!userId) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }
    const f = this.data.form
    const phone = String(f.phone || '').trim()
    if (!/^1\d{10}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的 11 位手机号', icon: 'none' })
      return
    }
    const payload = {
      userId: Number(userId),
      name: String(f.name || '').trim(),
      relation: f.relation || '亲属',
      phone
    }
    this.setData({ submitting: true })

    const editingId = this.data.editingId
    const task = editingId
      ? api.updateEmergencyContact(Object.assign({}, payload, { id: Number(editingId) }))
      : api.saveEmergencyContact(payload)

    task.then((res) => {
      if (res.code === 200) {
        wx.showToast({ title: editingId ? '修改成功' : '绑定成功', icon: 'success' })
        this.setData({
          editingId: '',
          form: { name: '', relation: '子女', phone: '' }
        })
        this.loadContacts()
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' })
      }
    }).catch(() => {
      wx.showToast({ title: '网络错误', icon: 'none' })
    }).finally(() => {
      this.setData({ submitting: false })
    })
  },

  /* 删除绑定 */
  onDelete(e) {
    const id = String(e.currentTarget.dataset.id)
    const item = this.data.contacts.find((c) => c.id === id)
    wx.showModal({
      title: '删除紧急联系人',
      content: `确定删除「${item ? item.name : '该联系人'}」吗？删除后 SOS 页面将不再显示该联系人`,
      success: (res) => {
        if (!res.confirm) return
        api.deleteEmergencyContact(id, this.getUserId()).then((r) => {
          if (r.code === 200) {
            wx.showToast({ title: '已删除', icon: 'success' })
            if (this.data.editingId === id) this.onCancelEdit()
            this.loadContacts()
          } else {
            wx.showToast({ title: r.message || '删除失败', icon: 'none' })
          }
        }).catch(() => {
          wx.showToast({ title: '网络错误', icon: 'none' })
        })
      }
    })
  },

  /* 去 SOS 求助页 */
  onGoSOS() {
    nav.open('/pages/emergency/index')
  }
})
