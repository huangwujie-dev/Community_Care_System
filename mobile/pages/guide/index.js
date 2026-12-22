const nav = require('../../utils/nav.js')
const tabs = require('../../utils/tabs.js')
const safeArea = require('../../utils/safe-area.js')

// 真机 Skyline 上 env(safe-area-inset-*) 不可靠，统一 JS 取值注入行内高度
const { statusBarHeight, safeBottom } = safeArea.getSafeArea()

/*
 * 线上养老服务指南（操作说明）
 *
 * 为什么要单独一页：首页那张「线上养老·服务指南」横幅原来点了直接跳服务大厅
 * 或智能助手，等于没解释「怎么用」。这页把主要操作按「干什么 → 点哪里 → 会发生什么」
 * 逐条写清楚，老人照着点就能走通；步骤文案尽量用页面上真实存在的按钮名。
 *
 * 内容按角色略有差异：家属端多一步「绑定/切换家人」，且底栏中间的按钮是拨打社区电话。
 */

// 老人端（被照护对象）
const ELDER_SECTIONS = [
  {
    key: 'order',
    title: '预约服务',
    brief: '选服务、填时间地址、提交，等社区安排上门',
    steps: [
      '首页点「服务预约」，或直接点服务分类图标，进入服务大厅',
      '左边选分类，点服务卡片可看价格、服务内容和服务商',
      '点「立即预约」，选预约日期与时间，填写服务地址（可补充需求描述和备注）',
      '提交后等社区派单，服务商接单后按约定时间上门'
    ],
    action: { label: '去服务大厅', kind: 'page', value: '/pages/services/index' }
  },
  {
    key: 'progress',
    title: '查看订单进度',
    brief: '谁接的单、什么时候上门，都在这看',
    steps: [
      '底栏点「订单」，按待服务 / 服务中 / 已完成 / 已取消分组显示',
      '点订单卡片看详情：服务商、上门时间、每一步状态都有记录',
      '服务商还没接单时，详情页底部可以「取消订单」',
      '服务做完进入「待评价」，评价后订单变为「已完成」'
    ],
    action: { label: '打开我的订单', kind: 'tab', value: 'orders' }
  },
  {
    key: 'evaluation',
    title: '给服务打分',
    brief: '服务完成后可以评价，帮社区把服务管好',
    steps: [
      '订单完成后，在订单详情点「去评价」',
      '打星并写下服务感受，提交后不能修改',
      '评价会展示给其他居民，也作为社区考核服务商的依据'
    ]
  },
  {
    key: 'health',
    title: '记录健康数据',
    brief: '血压、血糖、心率都能存下来看变化',
    steps: [
      '底栏点「健康」，顶部能看到血压、血糖、心率的最近一次数据',
      '点「＋ 添加健康记录」，填身高体重和本次测量值',
      '下面的时间线按日期倒序排列，点「编辑」可以改填错的数据'
    ],
    action: { label: '打开健康档案', kind: 'tab', value: 'health' }
  },
  {
    key: 'sos',
    title: '紧急求助',
    brief: '不舒服时一点就能叫到人',
    steps: [
      '首页左上角的「呼叫」按钮，或在「我的 → 紧急联系人」里进入，一点就拨打社区服务商电话，同时把位置上报给社区',
      '页面上已绑定的紧急联系人，点一下可以直接拨号',
      '还没添加家人号码的，先到「紧急联系人」里添加'
    ],
    action: { label: '打开紧急求助', kind: 'tab', value: 'sos' }
  },
  {
    key: 'agent',
    title: '用 AI助手说一句话下单',
    brief: '底栏中间的机器人按钮，说话或打字都行',
    steps: [
      '点底栏中间那颗凸起的机器人按钮，就进入 AI助手（家属端那颗是「呼叫」，拨社区电话）',
      '按住「按住说话」说需求，例如「明天早上帮我预约外出陪同服务」；也可以直接打字',
      '助手会整理成预约单，点确认后才真正下单，说「算了」可以撤销',
      '也能直接问：「这个月我下过哪些单」「我的服务地址是哪」'
    ],
    // 走底栏统一切页入口（tabs.go）：老人 → AI助手页；家属 → 提示只对老人开放
    action: { label: '打开 AI助手', kind: 'tab', value: 'agent' }
  }
]

// 家属端：多一条绑定与切换家人，排在第一位
const FAMILY_SECTION = {
  key: 'family',
  title: '绑定并切换家人',
  brief: '替老人下单、看健康、看订单',
  steps: [
    '先到「亲属绑定」填写老人手机号，绑定通过后即可代老人操作',
    '首页左上角可切换到要照看的家人，之后下单、看健康、看订单都是这位家人的数据',
    '家属端底栏中间是「呼叫」（拨社区电话），不是 AI助手——助手只对老人账号开放'
  ],
  action: { label: '去亲属绑定', kind: 'page', value: '/pages/family-bind/index' }
}

const FAQ = [
  {
    q: '说话没反应，识别不出？',
    a: '第一次用语音要允许麦克风权限。如果当时点了拒绝，到手机「设置 → 隐私 → 麦克风」里给微信打开，再重新进入小程序。'
  },
  {
    q: '提交后一直没人接单？',
    a: '社区会按服务地址安排服务商。超时没接可在订单详情看状态，急事直接点首页左上角「呼叫」打电话。'
  },
  {
    q: '地址填错了怎么办？',
    a: '服务商还没接单时，进订单详情取消后重新下单。常用地址在「我的 → 服务地址」里修改，下次会自动带出。'
  }
]

Page({
  data: {
    statusBarHeight,
    safeBottom,
    sections: ELDER_SECTIONS,
    faq: FAQ,
    openKey: ''
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const isFamily = Number(userInfo && userInfo.role) === 2
    this.setData({
      sections: isFamily ? [FAMILY_SECTION].concat(ELDER_SECTIONS) : ELDER_SECTIONS,
      // 默认展开第一条，页面一进来就能看到具体步骤
      openKey: isFamily ? FAMILY_SECTION.key : ELDER_SECTIONS[0].key
    })
  },

  onShow() {
    // 返回本页即解锁导航，保证「返回后马上点另一条」一定有效
    nav.reset()
  },

  /* 展开/收起某一条：再次点击同一条则收起 */
  onToggle(e) {
    const key = (e.currentTarget.dataset || {}).key || ''
    this.setData({ openKey: this.data.openKey === key ? '' : key })
  },

  /* 步骤底部的「去某某」：tab 用 tabs.go（回到容器页对应分栏），其余走 nav.open */
  onAction(e) {
    const ds = e.currentTarget.dataset || {}
    if (!ds.value) return
    if (ds.kind === 'tab') {
      tabs.go(ds.value)
      return
    }
    nav.open(ds.value)
  }
})
