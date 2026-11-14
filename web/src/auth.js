const TOKEN_KEY = 'care_auth'

/**
 * 保存登录信息到 localStorage
 * @param {{ id: number, phone: string, realName: string, role: number, roleName: string, token: string, avatar?: string, orgName?: string }} user
 */
export function saveAuth(user) {
  localStorage.setItem(TOKEN_KEY, JSON.stringify(user))
}

/**
 * 读取当前登录信息，未登录返回 null
 */
export function getAuth() {
  const raw = localStorage.getItem(TOKEN_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

/**
 * 获取当前 token
 */
export function getToken() {
  const auth = getAuth()
  return auth ? auth.token : null
}

/**
 * 清除登录状态
 */
export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY)
}

/**
 * 是否已登录
 */
export function isLoggedIn() {
  return getAuth() !== null
}

/**
 * 当前是否为平台管理员 (role === 9)
 */
export function isAdmin() {
  const auth = getAuth()
  return auth && auth.role === 9
}

/**
 * 当前是否为服务商管理员 (role === 3)
 */
export function isProvider() {
  const auth = getAuth()
  return auth && auth.role === 3
}
