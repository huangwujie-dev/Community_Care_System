/*
 * scripts/gen-tab-panes.cjs —— 由 tab 页生成容器页 swiper 用的 pane 组件
 *
 * 为什么需要它：
 *   底部 4 个 pane tab（首页/订单/健康/我的）既要是「独立页面」（深链直达、二级页跳转），
 *   又要在「容器页 pages/main/index」里作为 swiper 的一个 pane 被横向跟手滑动。
 *   （底栏中间的 SOS 不是 pane，见 utils/tabs.js 的 item.pane=false）
 *   两者必须共用同一份逻辑与样式，否则改一处漏一处必然会漂移。
 *   小程序里页面文件不能被其它页面当组件引用，所以这里做一次机械转换：
 *
 *     pages/<page>/index.js    → components/tab-pages/<pane>/index.js   （Page → Component(toComponent(...))）
 *     pages/<page>/index.wxml  → components/tab-pages/<pane>/index.wxml （去掉左右滑动手势绑定；tabBar 交给容器）
 *     pages/<page>/index.wxss  → components/tab-pages/<pane>/index.wxss （组件内不能用 page 选择器，改写）
 *     pages/<page>/index.json  → components/tab-pages/<pane>/index.json
 *
 * 源文件（pages/<page>/index.*）永远是唯一真源：改完页面后重跑本脚本即可。
 *   node scripts/gen-tab-panes.cjs            # 生成
 *   node scripts/gen-tab-panes.cjs --check     # 只校验生成物是否与源文件一致（CI/回归用）
 */

const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const MOBILE = path.join(ROOT, 'mobile')

// page: pages/<page>/ ；pane: components/tab-pages/<pane>/
// rootRule: 根节点类选择器（组件内没有 page 元素，原来写在 page{} 里的背景等要挪到根节点）
// rootExtra: 追加到根节点规则里的声明（保证 pane 能铺满 swiper-item）
// extraPatches: 其它需要改写的 css 片段
const MAP = [
  { page: 'index', pane: 'home', rootRule: '.page-scroll', rootExtra: [], patches: [] },
  {
    page: 'orders',
    pane: 'orders',
    rootRule: '.page',
    rootExtra: ['height: 100%;', 'background: #F6F7F8;', 'box-sizing: border-box;'],
    patches: []
  },
  {
    page: 'health',
    pane: 'health',
    rootRule: '.page',
    rootExtra: ['background-color: #F6F7F8;', 'position: relative;'],
    // 组件里有 5 个 pane 同时挂载，fixed 定位的元素会逃出 swiper-item 叠在别的 tab 上；
    // pane 根节点已 position: relative，改用 absolute 即可稳定地留在本页内
    patches: [[/position:\s*fixed;/g, 'position: absolute;']]
  },
  {
    page: 'profile',
    pane: 'profile',
    rootRule: '.page',
    rootExtra: ['background-color: #F6F7F8;'],
    patches: []
  },
  {
    // 紧急求助：不占 swiper 页（见 utils/tabs.js 的 item.pane=false），
    // 但仍要生成 pane 组件 —— 容器页把它当作「覆盖层」原地展开，
    // 这样点底栏 SOS 不跳转页面、底栏不会重建。独立页用法照旧保留（深链直达）。
    page: 'emergency',
    pane: 'emergency',
    rootRule: '.page',
    rootExtra: ['background-color: #F6F7F8;'],
    patches: []
  }
]

const HEADER = (src) =>
  '// ⚠️ 本文件由 scripts/gen-tab-panes.cjs 从 ' + src + ' 自动生成，请勿直接修改。\n' +
  '// 需要调整页面逻辑/样式，请改源文件后重跑： node scripts/gen-tab-panes.cjs\n'

function read(p) {
  // 源文件是 CRLF，生成物统一用 LF，便于空行收敛等文本处理
  return fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n')
}

/** JS：Page(config) → Component(toComponent(config))，并修正相对 require 深度 */
function buildJs(item) {
  const src = 'pages/' + item.page + '/index.js'
  let js = read(path.join(MOBILE, src))

  // components/tab-pages/<pane>/ 比 pages/<page>/ 深一层
  js = js.replace(/require\((['"])\.\.\/\.\.\//g, 'require($1../../../')

  // 滑动切页手势由容器页的 swiper 接管，pane 内不再绑定
  js = js.replace(/^[ \t]*onTabTouch(?:Start|Move|End|Cancel):[^\n]*\n/gm, '')

  const m = /^Page\(/m.exec(js)
  if (!m) throw new Error(src + '：未找到顶层 Page( 调用')
  const head = js.slice(0, m.index)
  const open = m.index + 'Page('.length
  const close = js.lastIndexOf(')')
  const body = js.slice(open, close) // { ... }
  const tail = js.slice(close + 1)

  const out =
    HEADER(src) +
    "const { toComponent } = require('../../../utils/tab-pane.js')\n" +
    head +
    'Component(toComponent(' +
    body +
    '))' +
    tail

  // 语法自检：只编译不执行（顶层 require 不会真正跑）
  // eslint-disable-next-line no-new-func
  new Function(out)
  return out
}

/** WXML：去掉左右滑动手势绑定；tabBar 只在独立页渲染 */
function buildWxml(item) {
  const src = 'pages/' + item.page + '/index.wxml'
  let wxml = read(path.join(MOBILE, src))

  wxml = wxml.replace(/[ \t]*bindtouch(?:start|move|end|cancel)="onTabTouch\w*"\n?/g, '')
  wxml = wxml.replace(/[ \t]*data-tab="[\w-]*"\n?/g, '')
  // 容器内由 pages/main 统一渲染一个 tabBar
  wxml = wxml.replace(/<tab-bar\b([^>]*?)\/>/g, (s, attrs) => '<tab-bar' + attrs.replace(/\s+$/, '') + ' wx:if="{{!embedded}}" />')
  // 删属性留下的空行收敛掉，避免生成物里出现大片空行
  wxml = wxml.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n')

  return '<!-- ⚠️ 由 scripts/gen-tab-panes.cjs 从 ' + src + ' 自动生成，请勿直接修改 -->\n' + wxml
}

/** WXSS：组件内禁用 page 选择器，把根节点需要的声明挪到根节点类上 */
function buildWxss(item) {
  const src = 'pages/' + item.page + '/index.wxss'
  let wxss = read(path.join(MOBILE, src))

  // 去掉 page { ... }（组件里没有 page 元素，该规则不会生效且会告警）
  wxss = wxss.replace(/^page\s*\{[^}]*\}\s*/m, '')

  // 根节点补声明：pane 必须铺满 swiper-item
  if (item.rootExtra.length) {
    const re = new RegExp('^' + item.rootRule.replace(/\./g, '\\.') + '\\s*\\{', 'm')
    if (!re.test(wxss)) throw new Error(src + '：未找到根节点规则 ' + item.rootRule)
    wxss = wxss.replace(re, item.rootRule + ' {\n  ' + item.rootExtra.join('\n  '))
  }

  item.patches.forEach(([re, to]) => {
    wxss = wxss.replace(re, to)
  })

  return '/* ⚠️ 由 scripts/gen-tab-panes.cjs 从 ' + src + ' 自动生成，请勿直接修改 */\n' + wxss
}

/** JSON：原页面 usingComponents 原样继承 + component: true */
function buildJson(item) {
  const src = 'pages/' + item.page + '/index.json'
  const cfg = JSON.parse(read(path.join(MOBILE, src)))
  const out = { component: true }
  if (cfg.usingComponents) out.usingComponents = cfg.usingComponents
  return JSON.stringify(out, null, 2) + '\n'
}

function outputs(item) {
  const dir = path.join(MOBILE, 'components', 'tab-pages', item.pane)
  return [
    [path.join(dir, 'index.js'), buildJs(item)],
    [path.join(dir, 'index.wxml'), buildWxml(item)],
    [path.join(dir, 'index.wxss'), buildWxss(item)],
    [path.join(dir, 'index.json'), buildJson(item)]
  ]
}

/** 生成全部文件的 [绝对路径, 内容] 列表（供 --check 与回归 harness 复用，不写盘） */
function buildAll() {
  const out = []
  MAP.forEach((item) => {
    const dir = path.join(MOBILE, 'components', 'tab-pages', item.pane)
    outputs(item).forEach(([file, content]) => out.push([file, content]))
  })
  return out
}

function main() {
  const check = process.argv.includes('--check')
  let changed = 0
  let diff = 0

  MAP.forEach((item) => {
    const dir = path.join(MOBILE, 'components', 'tab-pages', item.pane)
    if (!check) fs.mkdirSync(dir, { recursive: true })
  })

  buildAll().forEach(([file, content]) => {
    // 比对必须用原始字节：read() 会把 CRLF 归一成 LF，用它比对会让“磁盘上是 CRLF”的
    // 过期生成物永远被判为“无变化”，从此再也刷不新
    const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null
    if (old === content) return
    if (check) {
      diff++
      console.log('✗ 与源文件不一致：' + path.relative(ROOT, file))
      return
    }
    fs.writeFileSync(file, content)
    changed++
    console.log('✓ ' + path.relative(ROOT, file))
  })

  if (check) {
    console.log(diff ? '\n生成物过期 ' + diff + ' 个文件，请重跑 node scripts/gen-tab-panes.cjs' : '\n生成物与源文件一致 ✓')
    return diff
  }
  console.log('\n共写入 ' + changed + ' 个文件' + (changed ? '' : '（无变化）'))
  return 0
}

module.exports = { MAP, buildAll, main }

if (require.main === module) {
  process.exit(main() ? 1 : 0)
}
