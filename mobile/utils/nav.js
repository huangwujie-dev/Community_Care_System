// utils/nav.js —— 全局统一的二级页跳转入口
//
// 解决的问题：从二级页返回后「立刻」点击另一个卡片没反应。
// 原因有两层：
//   1) wx.navigateBack 的转场动画约 300ms，这段窗口内 tap 会被转场遮罩吞掉；
//   2) 页面 onShow 里发起的请求回来后 setData 重建列表，若正好落在转场窗口内，
//      用户手指按下的那个节点已被替换/移除，tap 同样不会触发。
// 做法：
//   - open()            跳转加锁，被转场拒绝时自动重试一次；锁有兜底超时，不会死锁
//   - reset()           每个页面 onShow 里调用：返回即解锁 →「返回后立刻点」一定有效
//   - afterTransition() 把 onShow 里的刷新推迟到转场结束后，避免 setData 撞进窗口
//   - cancelTransition() 页面 onHide 里调用，取消待执行的刷新

const RETRY_DELAY = 300        // 被拒后重试延迟（略大于转场时长）
const LOCK_TTL = 800           // 兜底解锁：即使 fail 回调丢失也不会永久锁死
const TRANSITION_DELAY = 350   // 微信返回转场约 300ms，留一点余量

let locked = false
let lockTimer = null

function unlock() {
  locked = false
  if (lockTimer) {
    clearTimeout(lockTimer)
    lockTimer = null
  }
}

/**
 * 打开二级页面。同一时刻只允许一次跳转；被转场拒绝时自动重试一次。
 * @param {string} url 页面路径（可带参数）
 * @param {object} [options] { retry: false } 可关闭自动重试
 * @returns {boolean} 是否发起了本次跳转
 */
function open(url, options) {
  const opts = options || {}
  if (!url || locked) return false

  locked = true
  if (lockTimer) clearTimeout(lockTimer)
  lockTimer = setTimeout(unlock, LOCK_TTL)

  wx.navigateTo({
    url,
    fail: () => {
      unlock()
      if (opts.retry === false) return
      // 转场尚未结束导致被拒：等转场结束后自动重试一次
      setTimeout(() => open(url, { retry: false }), RETRY_DELAY)
    }
  })
  return true
}

/** 页面 onShow 里调用：返回即解锁，保证「返回后立刻点另一个卡片」有效 */
function reset() {
  unlock()
}

/**
 * 返回上一页；如果本页已经是页面栈的最后一页（没有上一页可回），
 * 不去 wx.navigateBack 让小程序直接退出，而是 reLaunch 回首页（容器页默认首页 tab）。
 * 所有导航栏返回按钮 / 保存成功后的自动返回都走这里，行为统一。
 * @param {number} [delta=1] 返回的页面层数
 * @returns {boolean} true=执行了 navigateBack；false=已回退到首页
 */
function back(delta) {
  const d = Math.max(1, Number(delta) || 1)
  let depth = 0
  try {
    const pages = typeof getCurrentPages === 'function' ? (getCurrentPages() || []) : []
    depth = pages.length
  } catch (e) {
    depth = 0
  }
  if (depth > d) {
    wx.navigateBack({ delta: d })
    return true
  }
  // 栈里没有上一页（如分享/扫码/开发工具直接打开二级页）：先回首页
  wx.reLaunch({ url: '/pages/main/index?tab=home' })
  return false
}

/**
 * 把 onShow 里的刷新推迟到转场结束后执行。
 * 定时器挂在页面实例上（page._navTransitionTimer），多页面互不干扰。
 * @param {object} page 页面实例（this）
 * @param {Function} fn 刷新函数
 * @param {number} [delay] 默认 350ms
 */
function afterTransition(page, fn, delay) {
  if (!page || typeof fn !== 'function') return
  cancelTransition(page)
  page._navTransitionTimer = setTimeout(() => {
    page._navTransitionTimer = null
    fn()
  }, typeof delay === 'number' ? delay : TRANSITION_DELAY)
}

/** 页面 onHide 里调用：离开页面时取消待执行的刷新 */
function cancelTransition(page) {
  if (page && page._navTransitionTimer) {
    clearTimeout(page._navTransitionTimer)
    page._navTransitionTimer = null
  }
}

module.exports = { open, reset, afterTransition, cancelTransition, back }
