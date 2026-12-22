import axios from 'axios'
import { getToken, clearAuth } from './auth'

const request = axios.create({
  baseURL: '/api',
  timeout: 10000
})

// 请求拦截器：携带 token
request.interceptors.request.use(config => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = 'Bearer ' + token
  }
  return config
})

// 响应拦截器：token 过期跳登录页
request.interceptors.response.use(
  response => response,
  error => {
    if (error.response && error.response.status === 401) {
      clearAuth()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

/**
 * 用户登录
 * @param {{ phone: string, password: string }} data
 */
export function login(data) {
  return request.post('/user/login', data)
}

/**
 * 退出登录
 */
export function logout() {
  return request.post('/user/logout')
}

// === 工单/订单 ===
export function getOrdersByProvider(providerId) { return request.get(`/order/workOrder/listByProvider/${providerId}`) }
export function createOrder(data) { return request.post('/order/workOrder/createOrder', data) }
export function dispatchOrder(orderId, staffId, operatorId) {
  return request.post(`/order/workOrder/dispatch/${orderId}?staffId=${staffId}&operatorId=${operatorId}`)
}
export function getOrderList() { return request.get('/order/workOrder/list') }
export function completeOrder(orderId, operatorId) {
  return request.post(`/order/workOrder/complete/${orderId}?operatorId=${operatorId}`)
}
export function startOrder(orderId, operatorId) {
  return request.post(`/order/workOrder/start/${orderId}?operatorId=${operatorId}`)
}
export function assignProvider(orderId, providerId) {
  return request.post(`/order/workOrder/assignProvider/${orderId}?providerId=${providerId}`)
}
export function cancelOrder(orderId) {
  return request.post(`/order/workOrder/cancel/${orderId}`)
}
export function deleteOrder(orderId) {
  return request.delete(`/order/workOrder/${orderId}`)
}

// === 服务商 ===
export function getProviderList() { return request.get('/provider/list') }
export function getProviderByStatus(status) { return request.get(`/provider/listByStatus/${status}`) }
export function registerProvider(data) { return request.post('/provider/register', data) }
export function auditProvider(id, status, remark) {
  return request.put(`/provider/audit/${id}?status=${status}&remark=${encodeURIComponent(remark)}`)
}
export function getProviderDetail(id) { return request.get(`/provider/${id}`) }
export function updateProvider(data) { return request.put('/provider/update', data) }

// === 服务人员 ===
export function getStaffByProvider(providerId) { return request.get(`/provider/providerStaff/listByProvider/${providerId}`) }
export function getStaffByCommunity(communityId) { return request.get(`/provider/providerStaff/listByCommunity/${communityId}`) }
export function saveStaff(data) { return request.post('/provider/providerStaff/save', data) }
export function updateStaff(data) { return request.put('/provider/providerStaff/update', data) }
export function deleteStaff(id) { return request.delete(`/provider/providerStaff/${id}`) }

// === 服务商服务项 ===
export function getProviderServices(providerId) { return request.get(`/service/providerService/listByProvider/${providerId}`) }
export function saveProviderService(data) { return request.post('/service/providerService/save', data) }
export function updateProviderService(data) { return request.put('/service/providerService/update', data) }
export function deleteProviderService(id) { return request.delete(`/service/providerService/${id}`) }
export function toggleProviderServiceStatus(id, status) { return request.put(`/service/providerService/toggleStatus/${id}?status=${status}`) }

// === 平台服务项目录 ===
export function getServiceItems() { return request.get('/service/serviceItem/list') }
export function saveServiceItem(data) { return request.post('/service/serviceItem/save', data) }
export function updateServiceItem(data) { return request.put('/service/serviceItem/update', data) }
export function deleteServiceItem(id) { return request.delete(`/service/serviceItem/${id}`) }
export function getServiceCategories() { return request.get('/service/serviceCategory/list') }

/**
 * 图片访问前缀：数据库里存的是相对路径（如 /upload/avatar/2026/10/xxx.jpg），
 * 浏览器实际访问要经过网关 /api/upload/**（网关已白名单放行，无需 token），
 * 所以回显时统一拼这个前缀。
 */
export const FILE_BASE = '/api'

/**
 * 上传头像（老人/家属/服务商管理员/平台管理员通用）
 * @param {File} file 图片文件（png/jpg/webp/gif，≤5MB）
 * @returns {Promise<{data: {code: number, data: {avatar: string, url: string}}}>}
 *          avatar 为相对路径；接口已写入 care_user.avatar，回显用 FILE_BASE + avatar
 */
export function uploadAvatar(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request.post('/user/avatar/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000
  })
}

/**
 * 上传服务照片（服务商上架服务时用，可多张）
 * @param {File} file 图片文件（png/jpg/webp/gif，≤5MB）
 * @returns {Promise<{data: {code: number, data: {path: string, url: string}}}>}
 *          path 为相对路径（入库值），图片访问用 FILE_BASE/拼接（PC 端即 '/api' + path）
 */
export function uploadServiceImage(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request.post('/user/serviceImage/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000
  })
}

/**
 * 上传公告封面图（平台运营 / 服务商发布社区公告时用，单张）
 * @param {File} file 图片文件（png/jpg/webp/gif，≤5MB）
 * @returns {Promise<{data: {code: number, data: {path: string, url: string}}}>}
 *          path 为相对路径（入库到 care_announcement.image），回显用 FILE_BASE + path
 */
export function uploadNoticeImage(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request.post('/user/noticeImage/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000
  })
}

// === 服务上架审核 ===
export function getServiceAuditList(status) { return request.get(`/service/providerService/listByStatus/${status}`) }
export function auditService(id, status, remark) {
  return request.put(`/service/providerService/audit/${id}?status=${status}&remark=${encodeURIComponent(remark || '')}`)
}

// === 用户 ===
export function updateCommunity(userId, communityId) {
  return request.put(`/user/updateCommunity?userId=${userId}&communityId=${communityId}`)
}
export function getUserList(params) { return request.get('/user/list', { params }) }
export function updateUser(data) { return request.put('/user/update', data) }
export function getCommunities() { return request.get('/user/community/list') }

// === 社区管理（平台运营） ===
export function saveCommunity(data) { return request.post('/user/community/save', data) }
export function updateCommunityRecord(data) { return request.put('/user/community/update', data) }
export function deleteCommunity(id) { return request.delete(`/user/community/${id}`) }

// === 服务商可服务社区 ===
export function getProviderServiceArea(providerId) {
  return request.get('/provider/serviceArea' + (providerId ? `?providerId=${providerId}` : ''))
}
export function saveProviderServiceArea(names, providerId) {
  return request.put('/provider/serviceArea' + (providerId ? `?providerId=${providerId}` : ''), { names })
}

// === 评价 ===
export function getEvaluations() { return request.get('/evaluation/list') }
/** 当前登录用户可见的评价：服务商=本机构收到的评价，平台运营=全量（服务端按身份过滤） */
export function getMyEvaluations() { return request.get('/evaluation/mine') }

// === 系统配置 ===
export function getSystemConfig() { return request.get('/notice/systemConfig/list') }
export function saveSystemConfig(data) { return request.post('/notice/systemConfig/save', data) }
export function updateSystemConfig(data) { return request.put('/notice/systemConfig/update', data) }

// === 社区公告 ===
export function getAnnouncements() { return request.get('/notice/announcement/list') }
export function getMyAnnouncements() { return request.get('/notice/announcement/listMine') }
export function publishAnnouncement(data) { return request.post('/notice/announcement/save', data) }
/** 编辑已发布公告（仅平台运营；服务端只接受 status=1 的公告，只改标题/类型/内容/封面） */
export function updateAnnouncement(id, data) { return request.put(`/notice/announcement/update/${id}`, data) }
export function auditAnnouncement(id, pass, remark) {
  return request.put(`/notice/announcement/audit/${id}?pass=${pass}&remark=${encodeURIComponent(remark || '')}`)
}
export function deleteAnnouncement(id) { return request.delete(`/notice/announcement/${id}`) }

export default request
