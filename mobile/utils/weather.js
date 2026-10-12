// 实时天气工具：定位 → Open-Meteo 实时天气 + 逆地理城市名
//
// 真机可用性设计要点（历史问题：手机上一直显示「点击定位」）：
//   1) 定位与天气/城市名请求**相互独立**——旧实现用 Promise.all，城市名接口一挂温度也跟着作废
//   2) 所有网络请求带超时，避免真机定位/请求长时间挂起后界面一直停在「定位中…」
//   3) 定位失败自动降级为「网络定位（IP 城市，无需用户授权）」，手机上没给定位权限也能显示天气
//   4) 失败原因结构化返回（reason/tip/errMsg），调用方可在真机上直接展示，便于排查平台侧配置
//
// 依赖的第三方接口（免费、无需 key、均 https；真机/体验版需加入 request 合法域名）：
//   - 天气：      api.open-meteo.com
//   - 逆地理：    api.bigdatacloud.net（主）+ nominatim.openstreetmap.org（备）
//   - 网络定位：  ipapi.co
//
// 真机报错对照（详见 classifyLocationError）：
//   getLocation:fail auth deny            → 用户拒绝了定位授权
//   getLocation:fail system permission denied → 手机系统未允许微信定位
//   getLocation:fail ...privacy agreement → 后台未声明《用户隐私保护指引-位置信息》
//   getLocation:fail ...not declared      → 未在后台开通「地理位置」接口权限 / 类目不符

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

// 请求超时（真机上定位/请求挂起时避免界面卡在加载态）
const REQ_TIMEOUT_MS = 8000
const GEO_TIMEOUT_MS = 6000

/** 定位失败 errMsg → { reason, tip }，tip 为可直接展示给用户的中文可操作提示 */
function classifyLocationError(errMsg) {
  const msg = String(errMsg || '')
  if (/privacy|privacy agreement|scope is not declared/i.test(msg)) {
    return {
      reason: 'PRIVACY',
      tip: '微信尚未允许本小程序使用定位。需在小程序后台「设置 → 服务内容声明 → 用户隐私保护指引」中声明「位置信息」并通过审核。'
    }
  }
  if (/requiredPrivateInfos|not declared/i.test(msg)) {
    return {
      reason: 'DECLARE',
      tip: '本小程序未开通「地理位置」接口权限。需在小程序后台「开发管理 → 接口设置」申请开通，并确认服务类目符合要求。'
    }
  }
  if (/system permission denied|system denied/i.test(msg)) {
    return {
      reason: 'SYSTEM_DENIED',
      tip: '手机系统未允许微信获取位置。请到「手机设置 → 应用 → 微信 → 权限 → 位置信息」设为允许，并确认手机定位开关已打开。'
    }
  }
  if (/auth deny|auth denied|authorize no response|deny/i.test(msg)) {
    return {
      reason: 'AUTH_DENIED',
      tip: '定位权限被拒绝。请点右上角「⋯ → 设置」，打开「位置信息」后重试。'
    }
  }
  if (/timeout|time out/i.test(msg)) {
    return {
      reason: 'TIMEOUT',
      tip: '定位超时。请确认手机定位已打开、网络正常后重试。'
    }
  }
  if (/not in domain list|url not in/i.test(msg)) {
    return {
      reason: 'DOMAIN',
      tip: '请求域名未配置。需在小程序后台「开发管理 → 开发设置 → 服务器域名」加入 api.open-meteo.com 与 api.bigdatacloud.net。'
    }
  }
  return { reason: 'UNKNOWN', tip: '定位失败，请稍后重试。' }
}

/** 带超时的 GET；失败 reject(new Error(errMsg)) */
function rawRequest(url, timeout) {
  return new Promise((resolve, reject) => {
    let done = false
    const timer = setTimeout(() => {
      if (done) return
      done = true
      reject(new Error('request timeout: ' + url))
    }, timeout || REQ_TIMEOUT_MS)
    wx.request({
      url,
      method: 'GET',
      success(res) {
        if (done) return
        done = true
        clearTimeout(timer)
        if (res.statusCode === 200 && res.data) resolve(res.data)
        else reject(new Error('http ' + res.statusCode))
      },
      fail(err) {
        // 真机/工具未关闭域名校验时会走到这里（url not in domain list）
        if (done) return
        done = true
        clearTimeout(timer)
        const msg = (err && err.errMsg) || 'request:fail'
        console.warn('[weather] request fail:', url, msg)
        reject(new Error(msg))
      }
    })
  })
}

/**
 * 隐私授权前置：基础库 ≥2.32.3 且后台配置了隐私指引时，
 * 调用定位等隐私接口前需先获得用户同意（官方会弹隐私协议）。
 * 未配置隐私指引时这里会 fail，交由 getLocation 暴露真实失败原因，不阻断流程。
 */
function ensurePrivacy() {
  return new Promise((resolve) => {
    if (typeof wx.requirePrivacyAuthorize !== 'function') return resolve(true)
    wx.requirePrivacyAuthorize({
      success() { resolve(true) },
      fail() { resolve(true) }
    })
  })
}

/** 获取定位（gcj02），带超时；失败时 err.errMsg 为真实原因 */
function getLocation() {
  return new Promise((resolve, reject) => {
    let done = false
    const timer = setTimeout(() => {
      if (done) return
      done = true
      const e = new Error('getLocation:fail timeout')
      e.errMsg = 'getLocation:fail timeout'
      reject(e)
    }, REQ_TIMEOUT_MS)
    wx.getLocation({
      type: 'gcj02',
      success(loc) {
        if (done) return
        done = true
        clearTimeout(timer)
        resolve(loc)
      },
      fail(err) {
        // 打印真实失败原因，便于真机调试（授权拒绝/未声明权限/系统定位关）
        if (done) return
        done = true
        clearTimeout(timer)
        const msg = (err && err.errMsg) || 'getLocation:fail'
        console.warn('[weather] getLocation fail:', msg)
        const e = new Error(msg)
        e.errMsg = msg
        reject(e)
      }
    })
  })
}

/** 逆地理取城市名（主 BigDataCloud → 备 Nominatim）；都失败返回 ''（不影响温度展示） */
function reverseGeocode(lat, lon) {
  const bigData = 'https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat +
    '&longitude=' + lon + '&localityLanguage=zh'
  return rawRequest(bigData, GEO_TIMEOUT_MS)
    .then(geo => (geo && (geo.city || geo.locality || geo.principalSubdivision)) || '')
    .catch(() => null)
    .then(name => {
      if (name) return name
      const nominatim = 'https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&accept-language=zh-CN&lat=' +
        lat + '&lon=' + lon
      return rawRequest(nominatim, GEO_TIMEOUT_MS)
        .then(g => {
          const a = (g && g.address) || {}
          return a.city || a.town || a.state || a.county || ''
        })
        .catch(() => null)
        .then(n => n || '')
    })
}

/** 按坐标取实时天气；返回 { temp, icon, text }，温度取不到则 reject */
function fetchWeather(lat, lon) {
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat +
    '&longitude=' + lon + '&current=temperature_2m,weather_code&timezone=auto'
  return rawRequest(url).then(data => {
    const current = (data && data.current) || {}
    if (current.temperature_2m == null) throw new Error('weather payload empty')
    const code = current.weather_code != null ? current.weather_code : 2
    return {
      temp: Math.round(current.temperature_2m) + '°C',
      icon: WEATHER_ICON[code] || '⛅',
      text: WEATHER_TEXT[code] || '多云'
    }
  })
}

/**
 * 组装：天气请求与城市名请求相互独立（互不连坐）
 * @param {string} cityName 已知城市名（网络定位时直接给）；为空则逆地理查询
 * @returns {Promise<{city,temp,icon,text,source}|null>} 温度取不到返回 null
 */
function buildWeather(lat, lon, cityName, source) {
  const cityTask = cityName ? Promise.resolve(cityName) : reverseGeocode(lat, lon)
  return Promise.all([
    fetchWeather(lat, lon).catch(() => null),
    cityTask.catch(() => '')
  ]).then(results => {
    const w = results[0]
    if (!w) return null
    return { city: results[1] || '', temp: w.temp, icon: w.icon, text: w.text, source: source || 'gps' }
  })
}

/** 网络定位（IP，无需用户授权，精度到城市）：mp 无定位权限时的兜底 */
function ipLocate() {
  return rawRequest('https://ipapi.co/json/', GEO_TIMEOUT_MS)
    .then(d => {
      if (d && d.latitude != null && d.longitude != null) {
        return { latitude: d.latitude, longitude: d.longitude, city: d.city || d.region || '' }
      }
      return null
    })
    .catch(() => null)
}

/** 网络定位 → 天气；失败 reject（带 reason/tip） */
function loadWeatherByIp() {
  return ipLocate().then(ip => {
    if (!ip) throw Object.assign(new Error('ipLocate unavailable'), { reason: 'IP_FAIL', tip: '网络定位不可用，请检查网络后重试。' })
    return buildWeather(ip.latitude, ip.longitude, ip.city, 'ip').then(w => {
      if (!w) throw Object.assign(new Error('weather unavailable'), { reason: 'SERVICE', tip: '天气服务暂时不可用，请检查网络后重试。' })
      return w
    })
  })
}

/**
 * 拉取当前位置实时天气
 * @returns {Promise<object>} 成功：{city,temp,icon,text,source}；失败：{ok:false,reason,tip,errMsg}
 *
 * 链路：隐私授权 → GPS 定位 → 天气+城市名
 *        ↓(定位失败) 网络定位(IP) → 天气
 *        ↓(仍失败) 返回结构化失败信息（供界面提示与真机排查）
 */
function loadWeather() {
  return ensurePrivacy()
    .then(() => getLocation())
    .then(
      loc => buildWeather(loc.latitude, loc.longitude, '', 'gps').then(w => {
        if (!w) throw Object.assign(new Error('weather unavailable'), { reason: 'SERVICE', tip: '天气服务暂时不可用，请检查网络后重试。' })
        return w
      }),
      locErr => { throw locErr }
    )
    .catch(err => {
      // GPS 环节失败（权限/隐私/超时/系统）→ 降级网络定位
      console.warn('[weather] GPS 不可用，尝试网络定位兜底')
      return loadWeatherByIp().catch(() => null).then(ipRes => {
        if (ipRes) return ipRes
        const info = classifyLocationError(err && err.errMsg)
        return {
          ok: false,
          reason: (err && err.reason) || info.reason,
          tip: (err && err.tip) || info.tip,
          errMsg: (err && err.errMsg) || String((err && err.message) || err || '')
        }
      })
    })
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

module.exports = { loadWeather, locationDenied, classifyLocationError }
