// === 服务器地址（运行时动态获取，支持自动探测/手动切换） ===
// 默认 IP 只是兜底：真机上优先使用「自动探测到的可用地址」或手动设置的结果（存本地 Storage）
// 电脑换 Wi-Fi 后 IP 变了：小程序会自动探测；探测不到时到登录页底部「服务器地址」手动输入新 IP，无需改代码重新编译
// 项目上线：把 getBaseUrl() 的实现改成固定云域名（如 https://api.example.com/api）即可
const DEFAULT_SERVER_IP = '192.168.0.3'
const SERVER_IP_KEY = 'serverIp'

/** 当前生效的服务器 IP（Storage 里的手动/自动设置值优先，其次默认值） */
function getServerIp() {
  try {
    const saved = wx.getStorageSync(SERVER_IP_KEY)
    if (saved) return saved
  } catch (e) { /* Storage 不可用时走默认 */ }
  return DEFAULT_SERVER_IP
}

/** 手动设置服务器 IP（登录页「服务器地址」入口调用） */
function setServerIp(ip) {
  try { wx.setStorageSync(SERVER_IP_KEY, ip) } catch (e) { /* ignore */ }
}

/** 接口基地址（每次请求时实时计算，切 IP 立即生效） */
function getBaseUrl() {
  return 'http://' + getServerIp() + ':8080/api'
}

/**
 * 探测某个 IP 的网关是否可达（收到任何 HTTP 响应——包括 401——即视为可达）
 */
function probeServer(ip) {
  return new Promise((resolve) => {
    wx.request({
      url: 'http://' + ip + ':8080/api/user/community/list',
      timeout: 2500,
      success() { resolve(ip) },
      fail() { resolve(null) }
    })
  })
}

/**
 * 自动探测可用服务器地址：依次尝试「当前生效 IP → 默认 IP → localhost(开发者工具)」
 * 找到即写入 Storage 并返回该 IP；全部不通返回 null
 */
async function autoDetectServer() {
  const candidates = [getServerIp(), DEFAULT_SERVER_IP, 'localhost']
    .filter((v, i, a) => v && a.indexOf(v) === i)
  for (const ip of candidates) {
    const ok = await probeServer(ip)
    if (ok) {
      setServerIp(ok)
      return ok
    }
  }
  return null
}

/**
 * 弹窗让用户输入服务器 IP（电脑 ipconfig 里的 IPv4）
 * 返回 Promise：成功探测到并保存 → 新 IP；取消/失败 → null
 */
function promptServerAddress() {
  return new Promise((resolve) => {
    const current = getServerIp()
    wx.showModal({
      title: '服务器地址',
      editable: true,
      placeholderText: '电脑 IPv4，如 192.168.1.100',
      content: current === 'localhost' ? '' : current,
      success: (res) => {
        if (!res.confirm) return resolve(null)
        // 允许直接粘贴完整 URL：剥掉协议头和端口尾巴
        const ip = String(res.content || '').trim()
          .replace(/^https?:\/\//i, '')
          .replace(/:\d+.*$/, '')
          .replace(/\/.*$/, '')
        if (!ip) return resolve(null)
        setServerIp(ip)
        probeServer(ip).then((ok) => resolve(ok ? ip : null))
      },
      fail: () => resolve(null)
    })
  })
}

/**
 * 把数据库存的相对路径（如 /upload/avatar/2026/09/xx.jpg）拼成完整可访问 URL
 * 已是 http(s):// 开头的直接返回；本地包内路径（/images/...）原样返回
 */
function resolveFileUrl(rel) {
  if (!rel) return ''
  if (/^https?:\/\//i.test(rel)) return rel
  if (/^\/images\//.test(rel)) return rel
  return getBaseUrl() + rel
}

function uploadFile(options) {
  return new Promise((resolve, reject) => {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const token = userInfo.token || ''
    wx.uploadFile({
      url: getBaseUrl() + options.url,
      filePath: options.filePath,
      name: options.name || 'file',
      formData: options.formData || {},
      header: {
        'Authorization': 'Bearer ' + token
      },
      success(res) {
        if (res.statusCode === 401) {
          wx.clearStorageSync()
          wx.redirectTo({ url: '/pages/login/index' })
          return
        }
        // 网关/服务端返回的是 JSON 字符串
        try {
          resolve(JSON.parse(res.data))
        } catch (e) {
          resolve(res.data)
        }
      },
      fail(err) {
        // 网络不通（电脑 IP 变了/换了 Wi-Fi）：自动探测新地址并重试一次
        // 注意 uploadFile 的 errMsg 是 "uploadFile:fail ..."，与 request 的 "request:fail" 都要匹配
        if (!options._retried && err && /:fail/i.test(err.errMsg || '')) {
          options._retried = true
          const before = getServerIp()
          autoDetectServer().then((found) => {
            if (found && found !== before) {
              uploadFile(options).then(resolve, reject)
            } else {
              reject(err)
            }
          })
          return
        }
        reject(err)
      }
    })
  })
}

function request(options) {
  return new Promise((resolve, reject) => {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const token = userInfo.token || ''
    wx.request({
      url: getBaseUrl() + options.url,
      method: options.method || 'GET',
      data: options.data || {},
      header: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      success(res) {
        if (res.statusCode === 401) {
          wx.clearStorageSync()
          wx.redirectTo({ url: '/pages/login/index' })
          return
        }
        resolve(res.data)
      },
      fail(err) {
        // 网络不通（电脑 IP 变了/换了 Wi-Fi）：自动探测新地址并重试一次
        // 注意 uploadFile 的 errMsg 是 "uploadFile:fail ..."，与 request 的 "request:fail" 都要匹配
        if (!options._retried && err && /:fail/i.test(err.errMsg || '')) {
          options._retried = true
          const before = getServerIp()
          autoDetectServer().then((found) => {
            if (found && found !== before) {
              request(options).then(resolve, reject)
            } else {
              reject(err)
            }
          })
          return
        }
        reject(err)
      }
    })
  })
}

module.exports = {
  // 服务器地址管理（动态 IP）
  getServerIp,
  setServerIp,
  getBaseUrl,
  probeServer,
  autoDetectServer,
  promptServerAddress,
  resolveFileUrl,
  uploadFile,
  // 用户
  login: (data) => request({ url: '/user/login', method: 'POST', data }),
  sendCode: (phone) => request({ url: `/user/send-code?phone=${phone}`, method: 'POST' }),
  getUserDetail: (id) => request({ url: `/user/${id}` }),
  // 更新用户资料（昵称等）。后端 saveOrUpdate：有 id 即按 id 更新，非空字段才写库
  updateUser: (data) => request({ url: '/user/update', method: 'PUT', data }),
  mobileLogin: (data) => request({ url: '/user/mobile-login', method: 'POST', data }),
  updateCommunity: (userId, communityId) => request({ url: `/user/updateCommunity?userId=${userId}&communityId=${communityId}`, method: 'PUT' }),
  // 保存详细地址（楼栋单元门牌）；userId 省略即改自己，家属传绑定老人 id（家人地址）
  updateAddress: (address, userId) => request({
    url: '/user/address',
    method: 'PUT',
    data: userId ? { address, userId } : { address }
  }),
  // 上传头像（filePath 为本地临时文件路径）
  uploadAvatar: (filePath) => uploadFile({ url: '/user/avatar/upload', filePath, name: 'file' }),

  // 工单/订单
  createOrder: (data) => request({ url: '/order/workOrder/createOrder', method: 'POST', data }),
  getOrdersByElderly: (userId) => request({ url: `/order/workOrder/list?elderlyUserId=${userId}` }),
  getOrderDetail: (id) => request({ url: `/order/workOrder/${id}` }),
  getOrderList: () => request({ url: '/order/workOrder/list' }),
  cancelOrder: (id) => request({ url: `/order/workOrder/cancel/${id}`, method: 'POST' }),
  completeOrder: (id) => request({ url: `/order/workOrder/complete/${id}`, method: 'POST' }),
  updateOrder: (data) => request({ url: '/order/workOrder/update', method: 'PUT', data }),

  // 服务商
  getProviderList: () => request({ url: '/provider/list' }),
  getProviderByStatus: (status) => request({ url: `/provider/listByStatus/${status}` }),
  registerProvider: (data) => request({ url: '/provider/register', method: 'POST', data }),

  // 服务人员
  getStaffByCommunity: (communityId) => request({ url: `/provider/providerStaff/listByCommunity/${communityId}` }),
  getStaffByProvider: (providerId) => request({ url: `/provider/providerStaff/listByProvider/${providerId}` }),
  // 社区服务商联系方式（一键 SOS「呼叫社区」拨号：号码取 care_provider.contact_phone）
  getCommunityProvider: (userId) => request({ url: '/provider/communityContact' + (userId ? ('?userId=' + userId) : '') }),

  // 服务分类与服务项
  getServiceCategories: () => request({ url: '/service/serviceCategory/list' }),
  // communityName：我的小区（后端把「可服务该小区的服务商」排最前——优先显示附近服务）
  getServices: (categoryId, communityName) => {
    let qs = ''
    if (categoryId) qs += 'categoryId=' + categoryId
    if (communityName) qs += (qs ? '&' : '') + 'communityName=' + encodeURIComponent(communityName)
    return request({ url: '/service/providerService/list' + (qs ? '?' + qs : '') })
  },
  getServiceDetail: (id) => request({ url: `/service/providerService/${id}` }),

  // 智能助手（独立 Python 服务 9010，由网关 /api/agent/** 转发）
  // 后端会话按 userId 绑定，所以每次都要带上；community 用于「你所在小区」的地址拼装
  agentChat: (payload) => request({ url: '/agent/chat', method: 'POST', data: payload }),
  agentApprove: (payload) => request({ url: '/agent/approve', method: 'POST', data: payload }),
  agentHistory: (userId, community, threadId) => request({
    url: `/agent/history?userId=${userId}&role=1&community=${encodeURIComponent(community || '')}`
      + (threadId ? `&threadId=${encodeURIComponent(threadId)}` : '')
  }),
  // 清屏 / 新建会话：清空指定会话的聊天记录（不动订单等业务数据）
  agentReset: (payload) => request({ url: '/agent/reset', method: 'POST', data: payload }),
  // 按住说话：把录音（base64）交给服务端转文字，识别服务在 9010 里配置
  agentVoice: (payload) => request({ url: '/agent/voice', method: 'POST', data: payload }),

  // 健康档案
  getHealthRecords: (userId) => request({ url: `/health/healthRecord/list?userId=${userId}` }),
  getHealthRecordDetail: (id) => request({ url: `/health/healthRecord/${id}` }),
  saveHealthRecord: (data) => request({ url: '/health/healthRecord/save', method: 'POST', data }),
  updateHealthRecord: (data) => request({ url: '/health/healthRecord/update', method: 'PUT', data }),

  // 紧急事件
  createEmergency: (data) => request({ url: '/health/emergencyEvent/save', method: 'POST', data }),

  // 紧急联系人（我的紧急联系人页：手机号直接绑定，可改可删）
  getEmergencyContacts: (userId) => request({ url: `/health/emergencyContact/list?userId=${userId}` }),
  saveEmergencyContact: (data) => request({ url: '/health/emergencyContact/save', method: 'POST', data }),
  updateEmergencyContact: (data) => request({ url: '/health/emergencyContact/update', method: 'PUT', data }),
  deleteEmergencyContact: (id, userId) => request({ url: `/health/emergencyContact/${id}?userId=${userId}`, method: 'DELETE' }),

  // 家属绑定
  getFamilyBinds: (userId) => request({ url: `/user/familyBind/list?elderlyUserId=${userId}` }),
  saveFamilyBind: (data) => request({ url: '/user/familyBind/save', method: 'POST', data }),
  bindFamily: (data) => request({ url: '/user/familyBind/bindRegister', method: 'POST', data }),

  // 评价
  createEvaluation: (data) => request({ url: '/evaluation/save', method: 'POST', data }),
  getEvaluations: () => request({ url: '/evaluation/list' }),
  // 按工单查评价（订单详情页「我的评价」）
  getEvaluationByOrder: (orderId) => request({ url: `/evaluation/listByOrder?orderId=${orderId}` }),
  // 按服务商查评价（服务详情页展示所有用户的评价）
  getEvaluationsByProvider: (providerId, itemId) => request({
    url: itemId
      ? `/evaluation/listByProvider?providerId=${providerId}&itemId=${itemId}`
      : `/evaluation/listByProvider?providerId=${providerId}`
  }),

  // 社区
  getCommunities: () => request({ url: '/user/community/list' }),
  // 用户自助添加小区（列表里没有自己小区时）；同名已存在则直接返回已有社区
  addCommunity: (name) => request({ url: '/user/community/userAdd', method: 'POST', data: { name } }),

  // 社区公告
  getAnnouncements: () => request({ url: '/notice/announcement/listPublished' }),
  getAnnouncementDetail: (id) => request({ url: `/notice/announcement/${id}` })
}
