const api = require('./api')

/**
 * 解析当前登录用户的「服务对象老人」：
 * - 老人(role 1)：返回自己
 * - 家属(role 2)：返回绑定的老人（有多个时取第一条绑定关系）
 *
 * @returns Promise<{id, name, relation} | null>  未登录/未绑定时返回 null
 */
function resolveTargetElderly() {
  return new Promise((resolve) => {
    const userInfo = wx.getStorageSync('userInfo') || {}
    if (!userInfo.id) return resolve(null)
    if (userInfo.role !== 2) {
      return resolve({ id: userInfo.id, name: userInfo.realName || '我', relation: '本人' })
    }
    api.getFamilyBinds(userInfo.id).then((res) => {
      const list = res.data || res || []
      const mine = list.filter(b => String(b.familyUserId) === String(userInfo.id))
      if (!mine.length) return resolve(null)
      const bind = mine[0]
      api.getUserDetail(bind.elderlyUserId).then((r) => {
        const u = r.data || r || {}
        resolve({ id: bind.elderlyUserId, name: u.realName || '老人', relation: bind.relation || '' })
      }).catch(() => {
        resolve({ id: bind.elderlyUserId, name: '老人', relation: bind.relation || '' })
      })
    }).catch(() => resolve(null))
  })
}

const CACHE_KEY = 'targetElderly'

// 登录后调用：解析服务对象老人并写入本地缓存（供各页面同步读取）
function cacheTargetElderly() {
  return resolveTargetElderly().then((t) => {
    if (t) wx.setStorageSync(CACHE_KEY, t)
    return t
  })
}

// 同步读取登录时缓存的老人信息；没有缓存时返回 null（页面再走异步 resolveTargetElderly 兜底）
function getCachedTargetElderly() {
  try {
    return wx.getStorageSync(CACHE_KEY) || null
  } catch (e) {
    return null
  }
}

module.exports = { resolveTargetElderly, cacheTargetElderly, getCachedTargetElderly }
