/**
 * 智能助手「服务表格」渲染链路的回归脚本。
 *
 * 背景：线上出现过「气泡里空一块、表格没出来」，服务端内容里明明有 4 行表格。
 * 根因是表格用了横向 scroll-view，且宽度写成 100%（气泡是按内容收缩的，百分比没有解析基准，
 * Skyline 下算成 0 宽 → 整块不可见）。
 *
 * 这个脚本做两件事：
 *   1. 用页面里真实的 parseBlocks 解析一段真实答复，确认表格能被切成 {type:'table'} 块且行数完整；
 *   2. 静态校验模板/样式不再依赖 scroll-view、宽度由 .msg__bubble--wide + .md-table{width:100%} 给定。
 *
 * 运行： node scripts/harness-agent-table.cjs
 */
const fs = require('fs')
const path = require('path')

const MOBILE = path.join(__dirname, '..', 'mobile')
const PAGE_JS = path.join(MOBILE, 'pages/agent/index.js')
const PAGE_WXML = path.join(MOBILE, 'pages/agent/index.wxml')
const PAGE_WXSS = path.join(MOBILE, 'pages/agent/index.wxss')

let pass = 0
let fail = 0
function ok(name, cond, extra) {
  if (cond) {
    pass += 1
    console.log('  OK   ' + name)
  } else {
    fail += 1
    console.log('  FAIL ' + name + (extra ? '  -> ' + extra : ''))
  }
}

/** 从页面源码里把纯函数段抽出来执行（页面文件是 Page({...})，不能直接 require 拿内部函数） */
function loadParser() {
  const src = fs.readFileSync(PAGE_JS, 'utf8')
  const from = src.indexOf('function cleanLine')
  const to = src.indexOf('/** 草稿卡片的展示字段')
  if (from < 0 || to < 0) throw new Error('页面源码结构变了，取不到解析函数')
  const code = src.slice(from, to) + '\nmodule.exports = { parseBlocks, cellObjects, tableFlex, TABLE_FLEX }'
  const mod = { exports: {} }
  // eslint-disable-next-line no-new-func
  new Function('module', 'exports', code)(mod, mod.exports)
  return mod.exports
}

const { parseBlocks, TABLE_FLEX } = loadParser()

/** 读页面里真实的列权重，别在测试里另抄一份（改了一处另一处忘改就测不出来了） */
function FLEX_OF(kind) {
  const w = TABLE_FLEX && TABLE_FLEX[kind]
  if (!w) throw new Error('页面里找不到 TABLE_FLEX.' + kind)
  return w
}

console.log('\n[1] 真实答复能被切成「文字 + 表格 + 文字」')
const TABLE = [
  '| 编号 | 服务名称 | 价格 | 服务商 |',
  '| --- | --- | --- | --- |',
  '| 15 | 外出陪同出行 | ¥15.00/小时 | 乐享养老服务有限公司 |',
  '| 14 | 医院陪诊 | ¥59.90/次 | 乐享养老服务有限公司 |',
  '| 8 | 上门做饭 | ¥39.99/次 | 乐享养老服务有限公司 |',
  '| 7 | 社区助餐配送 | ¥39.99/次 | 乐享养老服务有限公司 |',
].join('\n')
const REPLY = '现在社区能约的服务一共 4 项：\n\n' + TABLE + '\n\n想约哪一项，把编号告诉我就行。'
{
  const blocks = parseBlocks(REPLY)
  ok('切成 3 块', blocks.length === 3, JSON.stringify(blocks.map(b => b.type)))
  ok('顺序是 文字 / 表格 / 文字',
    blocks[0].type === 'text' && blocks[1].type === 'table' && blocks[2].type === 'text',
    blocks.map(b => b.type).join(','))
  const table = blocks[1]
  ok('表头 4 列', table && table.head && table.head.length === 4,
    table && table.head && table.head.length)
  ok('数据行 4 行（一项都不能少）', table && table.rows.length === 4,
    table && table.rows.length)
  ok('表头没把分隔行当数据', table && table.rows[0].map(c => c.text).join('/') === '15/外出陪同出行/¥15.00/小时/乐享养老服务有限公司',
    table && JSON.stringify(table.rows[0]))
  ok('每格都带 flex 权重（窄屏才排得下 4 列）',
    table && table.head.every(c => typeof c.flex === 'number' && c.flex > 0),
    table && JSON.stringify(table.head.map(c => c.flex)))
  ok('第一段文字保留标点', blocks[0].text === '现在社区能约的服务一共 4 项：', blocks[0].text)
  ok('最后一段文字在', blocks[2].text === '想约哪一项，把编号告诉我就行。', blocks[2].text)
}

console.log('\n[2] 表格紧贴文字（没有空行）也认得出')
{
  const blocks = parseBlocks('服务清单：\n' + TABLE + '\n祝您生活愉快')
  ok('仍切成 3 块', blocks.length === 3, blocks.map(b => b.type).join(','))
  ok('表格 4 行', blocks[1] && blocks[1].rows.length === 4, blocks[1] && blocks[1].rows.length)
}

console.log('\n[3] 表格在前、说明在后（模型常见写法）')
{
  const blocks = parseBlocks(TABLE + '\n\n您想约第几项？')
  ok('第一块就是表格', blocks[0].type === 'table', blocks.map(b => b.type).join(','))
  ok('后面跟着说明文字', blocks[1] && blocks[1].type === 'text' && blocks[1].text.indexOf('您想约第几项') === 0,
    blocks[1] && blocks[1].text)
}

console.log('\n[4] 不是表格的内容不能误判成表格')
{
  const blocks = parseBlocks('这个月您一共下过 5 单，其中 1 单还在进行中。')
  ok('纯文字仍是 1 块', blocks.length === 1 && blocks[0].type === 'text', JSON.stringify(blocks))
  ok('竖线出现在句中也当文字',
    parseBlocks('价格是 15 元 | 20 元不等').length === 1)
}

console.log('\n[5] 4 列表格在 375pt 屏上每格最多两行（不然老人看不清、行会很高）')
{
  // 布局参数与 wxss 对齐：屏 750rpx，聊天区左右各 24rpx，头像 60 + 间隔 14
  const SCREEN = 750
  const BODY_PAD = 24 * 2
  const AVATAR = 60 + 14
  // 带表格的气泡左右内边距是 12rpx（见 .msg__bubble--wide），普通气泡才是 24rpx
  const BUBBLE_PAD = 12 * 2
  const CELL_PAD = 8 * 2
  const FONT = 24                       // 单元格字号 rpx
  const body = SCREEN - BODY_PAD
  const bubble = body - AVATAR          // .msg__bubble--wide 撑满剩余宽度
  const content = bubble - BUBBLE_PAD   // 表格 100%

  const textWidth = (s) => {
    let w = 0
    for (const ch of String(s)) {
      // 中文/全角按 1 个字宽，ASCII 按 0.55 个字宽（粗略但足够判断会不会挤成三行）
      w += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? FONT : FONT * 0.55
    }
    return w
  }
  const lines = (s, avail) => Math.max(1, Math.ceil(textWidth(s) / Math.max(1, avail)))

  const check = (label, weights, rows, mustOneLine) => {
    const total = weights.reduce((a, b) => a + b, 0)
    let worst = 0
    let worstCell = ''
    rows.forEach((row) => {
      row.forEach((cell, i) => {
        const avail = (content * weights[i]) / total - CELL_PAD
        const n = lines(cell, avail)
        if (n > worst) { worst = n; worstCell = cell }
      })
    })
    ok(label + '：最挤的格子也不超过 2 行', worst <= 2, worstCell + ' 需要 ' + worst + ' 行')
    mustOneLine.forEach(([text, i]) => {
      const avail = (content * weights[i]) / total - CELL_PAD
      ok(label + '：「' + text + '」单行放得下', lines(text, avail) === 1, avail.toFixed(1))
    })
  }

  // 服务表：编号 / 服务名称 / 价格 / 服务商
  check('服务表', FLEX_OF('service'), [
    ['15', '外出陪同出行', '¥15.00/小时', '乐享养老服务有限公司'],
    ['14', '医院陪诊', '¥59.90/次', '乐享养老服务有限公司'],
    ['8', '上门做饭', '¥39.99/次', '乐享养老服务有限公司'],
    ['7', '社区助餐配送', '¥39.99/次', '乐享养老服务有限公司'],
  ], [['15', 0], ['外出陪同出行', 1]])

  // 订单表：服务 / 服务日期（日期+时段最长）/ 状态 / 金额
  // 服务列**故意只给 3 个字宽**（2026-11-05 用户要求「服务一栏三个字一行」）：
  // 6 字服务名折成 3+3 两行，省下的宽度全给日期，换来日期带时段也能单行。
  // 所以服务名不再要求单行 —— 只有日期/状态/金额必须单行。
  check('订单表', FLEX_OF('order'), [
    ['外出陪同出行', '2026-09-22 08:30', '已完成', '¥59.90'],
    ['社区助餐配送', '2026-09-22 17:30', '待服务', '¥120.00'],
    ['医院陪诊', '2026-09-22 09:00', '已取消', '¥15.00'],
  ], [
    ['2026-09-22 08:30', 1],
    ['已完成', 2], ['待服务', 2],
    ['¥120.00', 3],
  ])

  // 「三个字一行」的正面断言：服务列一行正好卡在 3 个字（放得下 3、放不下 4）
  const orderTotal = FLEX_OF('order').reduce((a, b) => a + b, 0)
  const svcAvail = (content * FLEX_OF('order')[0]) / orderTotal - CELL_PAD
  const perLine = Math.floor(svcAvail / FONT)
  ok('订单表：服务列一行正好 3 个字', perLine === 3, '一行 ' + perLine + ' 字（可用 ' + svcAvail.toFixed(1) + 'rpx）')
  ok('订单表：6 字服务名折成整齐的 3+3 两行',
    lines('社区助餐配送', svcAvail) === 2, '需要 ' + lines('社区助餐配送', svcAvail) + ' 行')
}

{
  const wxml = fs.readFileSync(PAGE_WXML, 'utf8')
  const wxss = fs.readFileSync(PAGE_WXSS, 'utf8')

  console.log('\n[6] 模板与样式不再依赖 scroll-view（宽度必须由外层给死）')

  ok('表格不再用 scroll-view 承载', !/scroll-view[^>]*md-table/.test(wxml) && !/class="md-table"[^>]*scroll-x/.test(wxml))
  ok('表格块是普通 view', /<view class="md-table"[^>]*wx:elif="\{\{blk\.type === 'table'\}\}"/.test(wxml),
    (wxml.match(/<view class="md-table"[^>]*/) || [''])[0])
  ok('气泡按 hasTable 加宽', /class="msg__bubble \{\{item\.hasTable \? 'msg__bubble--wide' : ''\}\}"/.test(wxml),
    (wxml.match(/<view class="msg__bubble[^>]*/) || [''])[0])
  ok('单元格宽度用行内 flex', /style="flex: \{\{cell\.flex\}\}"/.test(wxml))

  ok('消息里算出了 hasTable', /hasTable: blocks\.some/.test(fs.readFileSync(PAGE_JS, 'utf8')))
  ok('.md-table 宽度 100%', /\.md-table\s*\{[\s\S]*?width:\s*100%/.test(wxss))
  ok('宽气泡 flex:1 + min-width:0（不然 100% 又没基准）',
    /\.msg__bubble--wide\s*\{[\s\S]*?flex:\s*1[\s\S]*?min-width:\s*0/.test(wxss))
  ok('单元格允许任意处换行', /\.md-table__cell\s*\{[\s\S]*?word-break:\s*break-all/.test(wxss))
  ok('不再有 min-width 撑破气泡的旧单元格规则',
    !/\.md-table__cell\s*\{[\s\S]*?min-width:\s*\d+rpx/.test(wxss))
  ok('旧的 .md-table__inner 已删干净', !/md-table__inner/.test(wxml) && !/md-table__inner/.test(wxss))
}

console.log('\n[7] 订单表格（四列、无订单号）：表型识别与列权重')
{
  // 服务端 query_orders 现在的真实输出格式（订单号列已去掉）
  const ORDER_REPLY = [
    '查询口径：下单日期，这个月',
    '共 3 条订单：',
    '',
    '| 服务 | 服务日期 | 状态 | 金额 |',
    '| --- | --- | --- | --- |',
    '| 助浴服务 | 2026-11-05 09:00 | 待服务 | ¥15.00 |',
    '| 社区助餐配送 | 2026-11-05 11:30 | 已完成 | ¥39.99 |',
    '| 医院陪诊 | 2026-11-06 08:30 | 已取消 | ¥59.90 |',
    '',
    '要取消哪一笔，跟我说一声。',
  ].join('\n')

  ok('订单答复里本来就没有订单号', !/WO\d{6,}/.test(ORDER_REPLY))
  const blocks = parseBlocks(ORDER_REPLY)
  const table = blocks.filter(b => b.type === 'table')[0]
  ok('识别出 1 张表格', !!table)
  ok('表头 4 列', table && table.head.length === 4, table && table.head.length)
  ok('数据行 3 行', table && table.rows.length === 3, table && table.rows.length)
  ok('表头文字正确',
    table && table.head.map(c => c.text).join('/') === '服务/服务日期/状态/金额',
    table && table.head.map(c => c.text).join('/'))
  ok('列权重取自 TABLE_FLEX.order（不按列序号套服务表那套）',
    table && JSON.stringify(table.head.map(c => c.flex)) === JSON.stringify(FLEX_OF('order')),
    table && JSON.stringify(table.head.map(c => c.flex)))
  ok('服务日期列权重最大（含时间的列最长）',
    FLEX_OF('order')[1] === Math.max.apply(null, FLEX_OF('order')),
    JSON.stringify(FLEX_OF('order')))
  ok('数据行沿用同一套权重',
    table && JSON.stringify(table.rows[0].map(c => c.flex)) === JSON.stringify(FLEX_OF('order')))

  // 服务表仍用自己那套：编号列必须最窄
  const svc = parseBlocks(TABLE).filter(b => b.type === 'table')[0]
  ok('服务表用 TABLE_FLEX.service',
    JSON.stringify(svc.head.map(c => c.flex)) === JSON.stringify(FLEX_OF('service')),
    JSON.stringify(svc.head.map(c => c.flex)))
  ok('服务表编号列最窄', FLEX_OF('service')[0] === Math.min.apply(null, FLEX_OF('service')))

  // 订单表「服务」列必须正好是 3 个汉字的宽：宽到能放 4 字就会把日期挤成两行，
  // 窄到放不下 3 字又会出现「2 字 + 一堆碎字」。按 750rpx 屏折算（表格可用 604rpx、
  // 单元格左右 padding 各 8rpx、字号 24rpx 即 1 汉字宽）后，内容宽应落在 [72, 96)。
  const CELL_BOX = 604
  const CELL_PAD = 16
  const orderFlex = FLEX_OF('order')
  const orderSum = orderFlex.reduce((a, b) => a + b, 0)
  const contentOf = i => CELL_BOX * orderFlex[i] / orderSum - CELL_PAD
  const svcWidth = contentOf(0)
  ok('服务列内容宽 ≈ 3 个字（3 字放得下、4 字放不下）',
    svcWidth >= 72 && svcWidth < 96, svcWidth.toFixed(1) + 'rpx')
  ok('服务日期列仍能单行放下「2026-11-05 09:00」（约 192rpx）',
    contentOf(1) >= 192, contentOf(1).toFixed(1) + 'rpx')
  ok('状态列放得下 3 字状态（约 72rpx）', contentOf(2) >= 72, contentOf(2).toFixed(1) + 'rpx')
  ok('金额列放得下 ¥120.00（约 96rpx）', contentOf(3) >= 96, contentOf(3).toFixed(1) + 'rpx')

  // 认不出表型时退化为等分，不能崩
  const other = parseBlocks('| A | B | C |\n| --- | --- | --- |\n| 1 | 2 | 3 |')
    .filter(b => b.type === 'table')[0]
  ok('认不出的表格退回等分权重',
    other && other.head.every(c => c.flex === 1), other && JSON.stringify(other.head.map(c => c.flex)))
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败\n')
process.exit(fail ? 1 : 0)
