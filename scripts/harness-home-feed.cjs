/*
 * scripts/harness-home-feed.cjs —— 首页内容流「公告图 / 服务封面」渲染回归
 *
 * 背景：首页内容流的图片有两个来源，历史实现都踩过坑：
 *   1) 社区公告封面：后端 care_announcement.image（PC 发布时上传的相对路径）
 *   2) 服务卡片封面：后端 care_provider_service.images 是 **JSON 数组字符串**
 *      （'["/upload/service/2026/09/x.png","..."]'），旧代码用 split(',')[0] 取第一张，
 *      拿到的是 '["/upload/service/2026/09/x.png"'，拼出来的 URL 打不开，
 *      于是首页服务卡片永远退化成插画底图（"服务图片不显示"）。
 *
 * 本脚本用 Node mock 掉 wx 运行时与 api 模块，直接跑 mobile/pages/index/index.js，
 * 用**真实接口返回结构**（含数据库里真实的 images 值）验证 cover 字段：
 *   1) 公告有 image → cover 是可访问的完整 URL
 *   2) 公告无 image → cover 为空（模板回退插画底图）
 *   3) 服务 images 为 JSON 数组 → cover 取第一张完整 URL，且不含 [" 等脏字符
 *   4) 服务 images 为空 → cover 为空
 *   5) 服务 images 是旧逗号分隔脏数据 → 兜底解析出第一张
 *   6) 非上架(status<>1) 服务被过滤
 *
 * 运行： node scripts/harness-home-feed.cjs
 */

const fs = require('fs')
const path = require('path')

const MOBILE = path.resolve(__dirname, '..', 'mobile')
const BASE = 'http://192.168.0.3:8080/api' // 与 utils/api.js 的 getBaseUrl() 一致

let pass = 0
let fail = 0

function ok(name, cond, extra) {
  if (cond) {
    pass++
    console.log('  ✓ ' + name)
  } else {
    fail++
    console.log('  ✗ ' + name + (extra ? '  → ' + extra : ''))
  }
}

/* ============ 真实数据形态（取自 2026-12 的库与接口返回） ============ */

const ANN_RAW = [
  {
    id: 10,
    title: '社区助餐服务升级通知',
    content: '自本月起社区助餐服务提标，新增两荤两素套餐，可在线预约。',
    image: '/upload/notice/2026/12/aaf24ecce1134cfdb1de18cf4790fa2b.png',
    type: '通知',
    publisherId: 9,
    publisherName: '平台运营',
    status: 1,
    publishTime: '2026-12-14T16:10:00'
  },
  {
    id: 6,
    title: '社区服务商中秋发放月饼',
    content: '请到服务商一楼大厅领取。',
    image: null, // 历史公告没有封面图
    type: '活动',
    publisherName: '乐享养老服务有限公司',
    status: 1,
    publishTime: '2026-09-20T09:00:00'
  }
]

const SVC_RAW = [
  {
    id: 7,
    name: '社区助餐配送',
    description: '为社区老人提供营养餐配送服务',
    providerName: '乐享养老服务有限公司',
    price: 20,
    unit: '次',
    status: 1,
    // 数据库里真实的 images 值：JSON 数组字符串
    images: '["/upload/service/2026/09/d4eb96633c9c45188edf95ae91885f29.png","/upload/service/2026/09/61ae8c86d1c84c6a8a0a2307921982c1.png"]'
  },
  {
    id: 8,
    name: '上门做饭',
    description: '专业护理员上门为老人烹饪',
    providerName: '乐享养老服务有限公司',
    price: 45,
    unit: '次',
    status: 1,
    images: null // 未上传服务照片
  },
  {
    id: 9,
    name: '旧数据脏格式服务',
    description: '早期逗号分隔路径',
    providerName: '康养中心',
    price: 30,
    unit: '次',
    status: 1,
    images: '/upload/service/2026/09/e1cccfaf59d940668f6e4ce10d43e95a.png,/upload/service/2026/09/64afc20fbedf46349bb650b1fa4ead23.png'
  },
  {
    id: 11,
    name: '已下架服务',
    description: '不该出现在首页',
    providerName: '康养中心',
    price: 10,
    unit: '次',
    status: 0,
    images: '["/upload/service/2026/09/f819fdac6f8a415ea892fcf66813b1a7.png"]'
  }
]

/* ============ mock 运行时 ============ */

// 记录快捷入口触发的系统调用（拨号 / 跳转 / 提示）
const calls = { phone: [], nav: [], toast: [] }

function makeWx() {
  return {
    getStorageSync: (k) => (k === 'userInfo' ? { id: 5, realName: '张阿姨', role: 1, communityName: '阳光花园社区' } : ''),
    setStorageSync: () => {},
    removeStorageSync: () => {},
    getWindowInfo: () => ({ statusBarHeight: 47, windowHeight: 812, safeArea: { top: 47, bottom: 778 } }),
    getSystemInfoSync: () => ({ statusBarHeight: 47, windowHeight: 812, safeArea: { top: 47, bottom: 778 } }),
    showToast: (o) => { calls.toast.push((o && o.title) || '') },
    showLoading: () => {},
    hideLoading: () => {},
    showModal: () => {},
    makePhoneCall: (o) => { calls.phone.push((o && o.phoneNumber) || '') },
    navigateTo: (o) => { calls.nav.push((o && o.url) || '') },
    reLaunch: (o) => { calls.nav.push((o && o.url) || '') },
    request: () => {},
    uploadFile: () => {}
  }
}

/** resolveFileUrl 的真实实现（utils/api.js 里是纯函数，这里等价复刻） */
function resolveFileUrl(rel) {
  if (!rel) return ''
  if (/^https?:\/\//i.test(rel)) return rel
  if (/^\/images\//.test(rel)) return rel
  return BASE + rel
}

/** 装配页面实例：mock api 模块 → Page 捕获配置 → 生成带 setData 的实例 */
function loadHomePage() {
  global.wx = makeWx()
  global.getApp = () => ({ globalData: {} })
  global.getCurrentPages = () => [{}]

  // mock 掉 utils/api.js，避免页面真的发请求
  const apiPath = require.resolve(path.join(MOBILE, 'utils', 'api.js'))
  require.cache[apiPath] = {
    id: apiPath,
    filename: apiPath,
    loaded: true,
    exports: {
      resolveFileUrl,
      getBaseUrl: () => BASE,
      getAnnouncements: () => Promise.resolve({ code: 200, data: ANN_RAW }),
      getServices: () => Promise.resolve({ code: 200, data: SVC_RAW }),
      getServiceCategories: () => Promise.resolve({ code: 200, data: [] }),
      getCommunities: () => Promise.resolve({ code: 200, data: [] }),
      updateCommunity: () => Promise.resolve({ code: 200 }),
      getServiceDetail: () => Promise.resolve({ code: 200, data: {} }),
      getAnnouncementDetail: () => Promise.resolve({ code: 200, data: {} }),
      // 「呼叫社区」拨号：社区服务商联系电话
      getCommunityProvider: () => Promise.resolve({
        code: 200,
        data: { contactPhone: '0755-1234 5678', orgName: '乐享养老服务有限公司' }
      }),
      probeServer: () => Promise.resolve('192.168.0.3')
    }
  }

  let captured = null
  global.Page = (cfg) => { captured = cfg }

  const pagePath = path.join(MOBILE, 'pages', 'index', 'index.js')
  delete require.cache[require.resolve(pagePath)]
  require(pagePath)
  if (!captured) throw new Error('Page() 未被调用，页面加载失败')

  const page = Object.assign({}, captured)
  page.data = JSON.parse(JSON.stringify(captured.data))
  // 极简 setData：支持 'a.b' 形式的键（页面里用它改 userInfo.name）
  page.setData = function (patch) {
    Object.keys(patch).forEach((k) => {
      if (k.indexOf('.') < 0) {
        this.data[k] = patch[k]
        return
      }
      const parts = k.split('.')
      let cur = this.data
      for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]]
      cur[parts[parts.length - 1]] = patch[k]
    })
  }
  return page
}

const isCleanUrl = (u) => typeof u === 'string' && /^http:\/\/[^/]+:8080\/api\/upload\//.test(u)
  && u.indexOf('[') < 0 && u.indexOf('"') < 0

/* ============ 用例 ============ */

async function main() {
  console.log('\n[1] 首页公告封面（公告发布时上传的图片）')
  const page = loadHomePage()
  await page.loadAnnouncements()
  const anns = page.data.announcements
  ok('公告条数正确', anns.length === 2, JSON.stringify(anns.map((a) => a.id)))
  const withImg = anns.find((a) => a.id === 10)
  ok('有 image 的公告 cover 是完整可访问 URL', isCleanUrl(withImg.cover), withImg.cover)
  ok('cover 指向 /upload/notice/ 目录', /\/upload\/notice\/2026\/12\//.test(withImg.cover), withImg.cover)
  const noImg = anns.find((a) => a.id === 6)
  ok('无 image 的公告 cover 为空（模板回退插画底图）', noImg.cover === '', noImg.cover)
  ok('正文摘要与时间仍正常', withImg.summary.length > 0 && withImg.time === '2026-12-14', withImg.time)

  console.log('\n[2] 首页服务卡片封面（服务上传的服务照片，第一张为封面）')
  await page.loadCategoryServices('1')
  const svcs = page.data.categoryServices
  ok('已下架服务被过滤，只剩 3 条', svcs.length === 3, JSON.stringify(svcs.map((s) => s.id)))
  const s7 = svcs.find((s) => s.id === 7)
  ok('JSON 数组 images 取到第一张完整 URL', isCleanUrl(s7.cover), s7.cover)
  ok('封面路径与数据库第一张一致', /d4eb96633c9c45188edf95ae91885f29\.png$/.test(s7.cover), s7.cover)
  const s8 = svcs.find((s) => s.id === 8)
  ok('images 为空的服务 cover 为空（模板回退插画底图）', s8.cover === '', s8.cover)
  const s9 = svcs.find((s) => s.id === 9)
  ok('旧逗号分隔脏数据也能兜底解析出封面', isCleanUrl(s9.cover) && /e1cccfaf/.test(s9.cover), s9.cover)
  ok('服务价格/服务商仍正常渲染', s7.price === '¥20/次' && s7.providerName.indexOf('乐享') === 0, s7.price)

  console.log('\n[3] 顶部公告胶囊条仍按标题滚动')
  ok('公告标题列表已装载', page.data.announcements.length === 2 && !!page.data.announcements[0].title)

  console.log('\n[4] 首页顶部快捷导航（我的社区/呼叫社区/亲属绑定/发布需求/健康档案）')
  const quick = page.data.quickFive
  ok('快捷入口共 5 项', quick.length === 5, JSON.stringify(quick.map((q) => q.label)))
  ok('第 2 项为「呼叫社区」并换用 qicon--call',
    quick[1].id === 'call' && quick[1].label === '呼叫社区' && quick[1].iconCls === 'qicon--call',
    JSON.stringify(quick[1]))
  ok('第 3 项为「亲属绑定」并换用 qicon--family',
    quick[2].id === 'family' && quick[2].label === '亲属绑定' && quick[2].iconCls === 'qicon--family',
    JSON.stringify(quick[2]))
  ok('预约服务 / 我的订单 已从快捷导航移除', !quick.some((q) => /预约服务|我的订单/.test(q.label)))
  const homeCss = fs.readFileSync(path.join(MOBILE, 'pages', 'index', 'index.wxss'), 'utf8')
  ok('新图标样式已定义且旧图标样式已移除',
    /\.qicon--call\s*\{/.test(homeCss) && /\.qicon--family\s*\{/.test(homeCss)
      && !/\.qicon--blue\s*\{/.test(homeCss) && !/\.qicon--cyan\s*\{/.test(homeCss))

  // 点击「呼叫社区」→ 取社区服务商电话并直接拨号（号码去掉空格/横线）
  page.onQuickFiveTap({ currentTarget: { dataset: { id: 'call' } } })
  await new Promise((r) => setTimeout(r, 30))
  ok('点击呼叫社区直接拨打社区服务商电话',
    calls.phone.length === 1 && calls.phone[0] === '075512345678',
    JSON.stringify(calls.phone))

  // 老人点击「亲属绑定」→ 跳转亲属绑定页
  page.onQuickFiveTap({ currentTarget: { dataset: { id: 'family' } } })
  ok('老人点击亲属绑定跳转 /pages/family-bind/index',
    calls.nav.length === 1 && calls.nav[0] === '/pages/family-bind/index',
    JSON.stringify(calls.nav))

  // 家属端点击「亲属绑定」→ 只提示，不进入老人侧页面
  require(path.join(MOBILE, 'utils', 'nav.js')).reset()
  calls.nav.length = 0
  calls.toast.length = 0
  page.data.isFamily = true
  page.onQuickFiveTap({ currentTarget: { dataset: { id: 'family' } } })
  ok('家属端点击亲属绑定仅提示不跳转',
    calls.nav.length === 0 && /仅对老人/.test(calls.toast[0] || ''),
    JSON.stringify(calls))

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败')
  process.exit(fail === 0 ? 0 : 1)
}

main().catch((e) => {
  console.error('\n运行异常：', e)
  process.exit(1)
})
