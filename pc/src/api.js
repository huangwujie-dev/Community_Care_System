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
    config.headers.Authorization = token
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

// === 服务商 ===
export function getProviderList() { return request.get('/provider/provider/list') }
export function getProviderByStatus(status) { return request.get(`/provider/provider/listByStatus/${status}`) }
export function registerProvider(data) { return request.post('/provider/provider/register', data) }
export function auditProvider(id, status, remark) {
  return request.put(`/provider/provider/audit/${id}?status=${status}&remark=${encodeURIComponent(remark)}`)
}
export function getProviderDetail(id) { return request.get(`/provider/provider/${id}`) }

// === 服务人员 ===
export function getStaffByProvider(providerId) { return request.get(`/provider/providerStaff/listByProvider/${providerId}`) }
export function getStaffByCommunity(communityId) { return request.get(`/provider/providerStaff/listByCommunity/${communityId}`) }
export function saveStaff(data) { return request.post('/provider/providerStaff/save', data) }
export function updateStaff(data) { return request.put('/provider/providerStaff/update', data) }
export function deleteStaff(id) { return request.delete(`/provider/providerStaff/${id}`) }

// === 服务商服务项 ===
export function getProviderServices(providerId) { return request.get(`/provider/providerService/listByProvider/${providerId}`) }
export function saveProviderService(data) { return request.post('/provider/providerService/save', data) }
export function updateProviderService(data) { return request.put('/provider/providerService/update', data) }
export function deleteProviderService(id) { return request.delete(`/provider/providerService/${id}`) }

// === 用户 ===
export function updateCommunity(userId, communityId) {
  return request.put(`/user/user/updateCommunity?userId=${userId}&communityId=${communityId}`)
}

export default request
