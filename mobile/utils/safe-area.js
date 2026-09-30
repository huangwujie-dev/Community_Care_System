// 统一获取状态栏高度 / 底部安全区高度（单位 px）
//
// 背景：本项目使用 Skyline 渲染器 + navigationStyle:custom，
// 真机上 WXSS 里的 env(safe-area-inset-*) 不可靠（常返回 0），
// 页面内容会被手机状态栏遮挡。官方 Skyline 示例的做法是
// JS 读取 statusBarHeight 后以纯像素写入行内样式。
// 所有页面统一从本模块取值，避免各页面重复实现。

let cache = null

function getSafeArea() {
  if (cache) return cache
  let statusBarHeight = 0
  let safeBottom = 0
  try {
    const win = (typeof wx.getWindowInfo === 'function' && wx.getWindowInfo()) || wx.getSystemInfoSync()
    // statusBarHeight 是最可靠的状态栏高度；老版本基础库退化用 safeArea.top
    statusBarHeight = win.statusBarHeight != null
      ? win.statusBarHeight
      : ((win.safeArea && win.safeArea.top) || 0)
    // 底部安全区 = 窗口高度 - safeArea.bottom（全面屏手势条高度，非全面屏为 0）
    if (win.safeArea && typeof win.windowHeight === 'number') {
      safeBottom = Math.max(0, win.windowHeight - win.safeArea.bottom)
    }
  } catch (e) {
    console.warn('[safe-area] 读取窗口信息失败，本次按 0 处理', e)
    // 失败不缓存：下次调用（wx 就绪后）还能取到真实值
    return { statusBarHeight: 0, safeBottom: 0 }
  }
  cache = { statusBarHeight: statusBarHeight || 0, safeBottom: safeBottom || 0 }
  return cache
}

module.exports = { getSafeArea }
