// utils/tab-pane.js —— 把「页面形状」的配置适配成「自定义组件形状」的配置
//
// 背景：底部 5 个 tab 页要同时满足两种用法：
//   1) 独立页面 —— 深链直达、二级页跳转（pages/<name>/index.js 里的 Page(config)）
//   2) 容器页 swiper 里的一个 pane —— 横向跟手滑动切页（components/tab-pages/<name>/index.js）
// 为了让两种用法共用「同一份」逻辑（避免复制两份代码后产生漂移），这里做一层薄适配：
//   Page 的 onLoad/onReady/onShow/onHide  →  组件的 attached/ready/pageLifetimes.show|hide
//   其余自定义方法原样搬进 methods（wxml 里的 bindtap 等照旧可用）
//
// 容器内额外提供两个“伪生命周期”供容器调用：
//   __paneShow() 等价页面 onShow（切到该 tab 时）
//   __paneHide() 等价页面 onHide（切离该 tab 时）
// 组件属性：
//   embedded  true=运行在容器内（tabBar 由容器统一渲染，页面自身不再渲染 tabBar）
//   params    等价页面 onLoad 的 options（由容器页透传，如 categoryId / elderlyUserId）

// 页面级生命周期：不进 methods，改由组件生命周期驱动
const LIFECYCLE = {
  onLoad: 1,
  onShow: 1,
  onHide: 1,
  onReady: 1,
  onUnload: 1,
  onPullDownRefresh: 1,
  onReachBottom: 1,
  onShareAppMessage: 1
}

/**
 * 页面配置 → 组件配置
 * @param {object} config Page({...}) 的配置对象（含 data 与页面级生命周期）
 * @returns {object} Component({...}) 的配置对象
 */
function toComponent(config) {
  config = config || {}
  const methods = {}

  Object.keys(config).forEach((key) => {
    if (key === 'data' || LIFECYCLE[key]) return
    methods[key] = config[key]
  })

  const call = (fn, ctx, arg) => {
    if (typeof fn === 'function') fn.call(ctx, arg)
  }

  const componentConfig = {
    properties: {
      // 容器内运行：本页不再渲染自己的 tabBar（由容器统一渲染一个）
      embedded: { type: Boolean, value: false },
      // 等价页面 onLoad(options)
      params: { type: Object, value: {} }
    },
    // 深拷贝：同一个组件被容器与独立页各实例化一次时互不共享默认数据
    data: JSON.parse(JSON.stringify(config.data || {})),
    methods: methods,
    lifetimes: {
      attached() {
        call(config.onLoad, this, this.data.params || {})
      },
      ready() {
        call(config.onReady, this)
      },
      detached() {
        call(config.onUnload, this)
      }
    },
    pageLifetimes: {
      // 独立页用法：跟随所在页面显示/隐藏。容器内由容器通过 __paneShow 精确驱动，
      // 否则容器页露出时会同时刷新全部已挂载 pane，产生无谓请求。
      show() {
        if (!this.data.embedded) call(config.onShow, this)
      },
      hide() {
        if (!this.data.embedded) call(config.onHide, this)
      }
    }
  }

  // 容器调用：切到本 tab / 切离本 tab
  componentConfig.methods.__paneShow = function () {
    call(config.onShow, this)
  }
  componentConfig.methods.__paneHide = function () {
    call(config.onHide, this)
  }

  return componentConfig
}

module.exports = { toComponent }
