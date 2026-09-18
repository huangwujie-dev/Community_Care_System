const BASE_URL = 'http://localhost:8080/api'

function request(options) {
  return new Promise((resolve, reject) => {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const token = userInfo.token || ''
    wx.request({
      url: BASE_URL + options.url,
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
        reject(err)
      }
    })
  })
}

module.exports = {
  // 用户
  login: (data) => request({ url: '/user/login', method: 'POST', data }),
  sendCode: (phone) => request({ url: `/user/send-code?phone=${phone}`, method: 'POST' }),
  mobileLogin: (data) => request({ url: '/user/mobile-login', method: 'POST', data }),
  updateCommunity: (userId, communityId) => request({ url: `/user/updateCommunity?userId=${userId}&communityId=${communityId}`, method: 'PUT' }),

  // 工单/订单
  createOrder: (data) => request({ url: '/order/workOrder/createOrder', method: 'POST', data }),
  getOrdersByElderly: (userId) => request({ url: `/order/workOrder/list?elderlyUserId=${userId}` }),
  getOrderDetail: (id) => request({ url: `/order/workOrder/${id}` }),
  getOrderList: () => request({ url: '/order/workOrder/list' }),
  cancelOrder: (id) => request({ url: `/order/workOrder/cancel/${id}`, method: 'POST' }),
  completeOrder: (id) => request({ url: `/order/workOrder/complete/${id}`, method: 'POST' }),

  // 服务商
  getProviderList: () => request({ url: '/provider/list' }),
  getProviderByStatus: (status) => request({ url: `/provider/listByStatus/${status}` }),
  registerProvider: (data) => request({ url: '/provider/register', method: 'POST', data }),

  // 服务人员
  getStaffByCommunity: (communityId) => request({ url: `/provider/providerStaff/listByCommunity/${communityId}` }),
  getStaffByProvider: (providerId) => request({ url: `/provider/providerStaff/listByProvider/${providerId}` }),

  // 服务分类与服务项
  getServiceCategories: () => request({ url: '/service/serviceCategory/list' }),
  getServices: (categoryId) => request({ url: categoryId ? `/service/providerService/list?categoryId=${categoryId}` : '/service/providerService/list' }),
  getServiceDetail: (id) => request({ url: `/service/providerService/${id}` }),

  // 健康档案
  getHealthRecords: (userId) => request({ url: `/health/healthRecord/list?userId=${userId}` }),
  saveHealthRecord: (data) => request({ url: '/health/healthRecord/save', method: 'POST', data }),

  // 紧急事件
  createEmergency: (data) => request({ url: '/health/emergencyEvent/save', method: 'POST', data }),

  // 家属绑定
  getFamilyBinds: (userId) => request({ url: `/user/familyBind/list?elderlyUserId=${userId}` }),
  saveFamilyBind: (data) => request({ url: '/user/familyBind/save', method: 'POST', data }),

  // 评价
  createEvaluation: (data) => request({ url: '/evaluation/save', method: 'POST', data }),

  // 社区
  getCommunities: () => request({ url: '/user/community/list' }),

  // 公告
  getNotices: () => request({ url: '/notice/notification/list' })
}
