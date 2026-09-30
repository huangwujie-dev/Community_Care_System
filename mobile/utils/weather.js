// 实时天气工具：定位 → Open-Meteo 实时天气 + BigDataCloud 逆地理城市名
// 两个服务都免费、无需 key、支持 https
//
// 城市名获取链路：wx.getLocation(gcj02) → BigDataCloud reverse-geocode-client（中文）
// 温度/天气：同一坐标 → Open-Meteo current=temperature_2m,weather_code
// 任一环节失败都返回 null，调用方保持原有静态展示即可

// WMO weather code → 小程序展示文案与图标（老人可读的中文描述）
const WEATHER_TEXT = {
  0: '晴', 1: '晴间少云', 2: '多云', 3: '阴',
  45: '雾', 48: '雾凇',
  51: '小毛毛雨', 53: '毛毛雨', 55: '大毛毛雨',
  56: '冻毛毛雨', 57: '强冻毛毛雨',
  61: '小雨', 63: '中雨', 65: '大雨',
  66: '冻雨', 67: '强冻雨',
  71: '小雪', 73: '中雪', 75: '大雪', 77: '雪粒',
  80: '小阵雨', 81: '阵雨', 82: '强阵雨',
  85: '小阵雪', 86: '阵雪',
  95: '雷阵雨', 96: '雷雨伴冰雹', 99: '强雷雨冰雹'
}

const WEATHER_ICON = {
  0: '☀', 1: '🌤', 2: '⛅', 3: '☁',
  45: '🌫', 48: '🌫',
  51: '🌦', 53: '🌦', 55: '🌧', 56: '🌧', 57: '🌧',
  61: '🌦', 63: '🌧', 65: '🌧', 66: '🌧', 67: '🌧',
  71: '🌨', 73: '🌨', 75: '❄', 77: '🌨',
  80: '🌦', 81: '🌧', 82: '🌧',
  85: '🌨', 86: '❄',
  95: '⛈', 96: '⛈', 99: '⛈'
}

function rawRequest(url) {
  return new Promise((resolve, reject) => {
    wx.request({
      url,
      method: 'GET',
      success(res) {
        if (res.statusCode === 200 && res.data) resolve(res.data)
        else reject(new Error('http ' + res.statusCode))
      },
      fail(err) {
        // 真机/工具未关闭域名校验时会走到这里（url not in domain list）
        console.warn('[weather] request fail:', url, err && err.errMsg)
        reject(err)
      }
    })
  })
}

function getLocation() {
  return new Promise((resolve, reject) => {
    wx.getLocation({
      type: 'gcj02',
      success: resolve,
      fail(err) {
        // 打印真实失败原因，便于真机调试（授权拒绝/未声明权限/系统定位关）
        console.warn('[weather] getLocation fail:', err && err.errMsg)
        reject(err)
      }
    })
  })
}

/**
 * 拉取当前城市实时天气
 * @returns {Promise<{city:string, temp:string, icon:string, text:string}|null>} 失败返回 null
 */
function loadWeather() {
  return getLocation().then(loc => {
    const lat = loc.latitude
    const lon = loc.longitude
    const weatherUrl = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat +
      '&longitude=' + lon + '&current=temperature_2m,weather_code&timezone=auto'
    const geoUrl = 'https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat +
      '&longitude=' + lon + '&localityLanguage=zh'
    return Promise.all([rawRequest(weatherUrl), rawRequest(geoUrl)]).then(results => {
      const wxData = results[0] || {}
      const geo = results[1] || {}
      const current = wxData.current || {}
      const code = current.weather_code != null ? current.weather_code : 2
      const temp = current.temperature_2m != null ? Math.round(current.temperature_2m) + '°C' : ''
      // 城市名优先级：city（市）→ locality（区县）→ principalSubdivision（省）
      const city = geo.city || geo.locality || geo.principalSubdivision || ''
      return {
        city,
        temp,
        icon: WEATHER_ICON[code] || '⛅',
        text: WEATHER_TEXT[code] || '多云'
      }
    })
  }).catch(() => null)
}

/**
 * 失败原因查询：定位授权被拒时返回 true（调用方可引导用户去设置页打开）
 */
function locationDenied() {
  return new Promise((resolve) => {
    wx.getSetting({
      success(s) { resolve(s.authSetting['scope.userLocation'] === false) },
      fail() { resolve(false) }
    })
  })
}

module.exports = { loadWeather, locationDenied }
