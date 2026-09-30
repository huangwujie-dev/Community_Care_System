// app.js
const api = require('./utils/api.js')

App({
  globalData: {
    userInfo: null
  },

  onLaunch() {
    // 启动时静默探测可用服务器地址：电脑换 Wi-Fi 后 IP 变化也能自动连上
    // 探测不到时不弹窗——具体请求失败时 request 内还会再探测并重试一次
    api.autoDetectServer().catch(() => {})
  }
})
