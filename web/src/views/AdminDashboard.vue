<template>
  <div class="dashboard-page" :class="{ 'is-compact': density === 'compact' }">
    <!-- 顶部欢迎与工具栏 -->
    <div v-if="showBanner" class="hero-banner">
      <div class="hero-left">
        <div class="hero-badge">
          <span class="pulse-dot"></span>
          <span>平台运营实时概览</span>
        </div>
        <h2 class="hero-title">{{ greeting }}，{{ userName }}</h2>
        <p class="hero-desc">
          {{ todayDisplay }} · 当前共有
          <strong>{{ todoList.length }}</strong> 项待办提醒，今日新增工单
          <strong>{{ todayOrders }}</strong> 单
        </p>
      </div>
      <div class="hero-actions">
        <el-button class="hero-btn" :icon="Refresh" :loading="refreshing" @click="handleRefresh">
          刷新数据
        </el-button>
        <el-button class="hero-btn primary" :icon="Operation" @click="customDrawer = true">
          自定义首页
        </el-button>
      </div>
    </div>

    <!-- 若隐藏了横幅，保留一个轻量的悬浮自定义入口栏 -->
    <div v-else class="mini-toolbar">
      <span class="mini-date">{{ todayDisplay }}</span>
      <div class="mini-right">
        <el-button size="small" :icon="Refresh" :loading="refreshing" @click="handleRefresh">刷新</el-button>
        <el-button size="small" type="primary" plain :icon="Operation" @click="customDrawer = true">
          自定义首页
        </el-button>
      </div>
    </div>

    <!-- 按自定义顺序与栅格自适应渲染各个独立模块 -->
    <el-row :gutter="gridGutter" class="widgets-row">
      <el-col
        v-for="sec in packedWidgets"
        :key="sec.id"
        :xs="24"
        :lg="sec.effectiveSpan"
        class="widget-col"
      >
        <!-- 1. 顶部 KPI -->
        <el-row v-if="sec.id === 'kpi'" :gutter="gridGutter" class="stat-inner-row">
          <el-col :xs="24" :sm="12" :lg="6" v-for="item in statCards" :key="item.key" class="stat-inner-col">
            <el-card
              shadow="hover"
              class="stat-card"
              :style="{ '--card-accent': item.color, '--card-soft': item.bg }"
              @click="router.push(item.to)"
            >
              <div class="stat-glow"></div>
              <div class="stat-top">
                <div class="stat-icon" :style="{ background: item.iconBg, color: item.color }">
                  <el-icon :size="20"><component :is="item.icon" /></el-icon>
                </div>
                <span class="stat-chip" :style="{ background: item.bg, color: item.color }">{{ item.chip }}</span>
              </div>
              <div class="stat-value">
                {{ item.value }}<span v-if="item.unit" class="stat-unit">{{ item.unit }}</span>
              </div>
              <div class="stat-label">{{ item.label }}</div>
              <div class="stat-foot">
                <span>{{ item.foot }}</span>
                <el-icon class="stat-go"><ArrowRight /></el-icon>
              </div>
            </el-card>
          </el-col>
        </el-row>

        <!-- 2. 快捷功能入口 -->
        <el-card v-else-if="sec.id === 'quick'" shadow="hover" class="quick-card">
          <div class="quick-grid">
            <div
              v-for="q in quickActions"
              :key="q.to"
              class="quick-item"
              @click="router.push(q.to)"
            >
              <div class="quick-icon" :style="{ background: q.bg, color: q.color }">
                <el-icon :size="19"><component :is="q.icon" /></el-icon>
              </div>
              <div class="quick-meta">
                <span class="quick-name">{{ q.label }}</span>
                <span class="quick-sub">{{ q.desc }}</span>
              </div>
            </div>
          </div>
        </el-card>

        <!-- 3. 最近工单（独立开关） -->
        <el-card v-else-if="sec.id === 'orders'" shadow="hover" class="table-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #0d9488"></span>
                <span class="card-title">最近工单</span>
              </div>
              <el-button link type="primary" size="small" @click="router.push('/admin/workorders')">
                查看全部 <el-icon class="el-icon--right"><ArrowRight /></el-icon>
              </el-button>
            </div>
          </template>
          <el-table v-loading="loadingOrders" :data="recentWorkorders" stripe style="width: 100%">
            <el-table-column prop="orderNo" label="工单号" min-width="175" show-overflow-tooltip>
              <template #default="{ row }">
                <span class="mono-no">{{ row.orderNo }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="serviceName" label="服务项目" min-width="110" />
            <el-table-column prop="elderlyName" label="服务对象" width="95" />
            <el-table-column prop="status" label="状态" width="95">
              <template #default="{ row }">
                <el-tag :type="statusType(row.status)" effect="light" round>
                  {{ statusText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="预约时间" width="160">
              <template #default="{ row }">
                <span class="time-text">{{ row.appointmentDate }} {{ row.appointmentTime }}</span>
              </template>
            </el-table-column>
          </el-table>
        </el-card>

        <!-- 4. 待办事项（独立开关） -->
        <el-card v-else-if="sec.id === 'todos'" shadow="hover" class="todo-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #f59e0b"></span>
                <span class="card-title">待办事项</span>
              </div>
              <span class="todo-count" :class="{ zero: !todoList.length }">{{ todoList.length }}</span>
            </div>
          </template>
          <ul class="todo-list">
            <li v-for="todo in todoList" :key="todo.id" class="todo-item" @click="router.push(todo.to)">
              <span class="todo-badge" :style="{ background: todo.soft, color: todo.color }">
                <span class="todo-dot" :style="{ backgroundColor: todo.color }"></span>
              </span>
              <div class="todo-body">
                <p class="todo-title">{{ todo.title }}</p>
                <p class="todo-time">{{ todo.time }}</p>
              </div>
              <el-icon class="todo-arrow" :size="14"><ArrowRight /></el-icon>
            </li>
            <li v-if="!todoList.length && !loadingTodos" class="todo-empty">
              <div class="empty-badge">✓</div>
              <p>当前暂无待办事项，各项运营井然有序</p>
            </li>
          </ul>
        </el-card>

        <!-- 5. 工单与营收趋势（独立开关） -->
        <el-card v-else-if="sec.id === 'trend'" shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #14b8a6"></span>
                <span class="card-title">工单与营收趋势</span>
              </div>
              <el-radio-group v-model="trendRange" size="small">
                <el-radio-button value="7d">近 7 天</el-radio-button>
                <el-radio-button value="6m">近 6 个月</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <ChartBox :option="trendOption" :height="chartHeightPrimary" />
        </el-card>

        <!-- 6. 工单状态占比（独立开关） -->
        <el-card v-else-if="sec.id === 'status'" shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #6366f1"></span>
                <span class="card-title">工单状态占比</span>
              </div>
              <span class="card-sub">共 {{ orders.length }} 单</span>
            </div>
          </template>
          <ChartBox v-if="statusData.length" :option="statusOption" :height="chartHeightPrimary" />
          <el-empty v-else description="暂无工单数据" :image-size="70" :style="{ height: chartHeightPrimary }" />
        </el-card>

        <!-- 7. 热门服务 TOP5（独立开关） -->
        <el-card v-else-if="sec.id === 'service'" shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #0891b2"></span>
                <span class="card-title">热门服务 TOP5</span>
              </div>
              <span class="card-sub">按预约订单量排序</span>
            </div>
          </template>
          <ChartBox v-if="topServices.length" :option="serviceOption" :height="chartHeightSecondary" />
          <el-empty v-else description="暂无服务订单" :image-size="70" :style="{ height: chartHeightSecondary }" />
        </el-card>

        <!-- 8. 服务满意度分布（独立开关） -->
        <el-card v-else-if="sec.id === 'score'" shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #16a34a"></span>
                <span class="card-title">服务满意度分布</span>
              </div>
              <span class="card-sub">共 {{ ratedCount }} 条评价</span>
            </div>
          </template>
          <ChartBox v-if="ratedCount" :option="scoreOption" :height="chartHeightSecondary" />
          <el-empty v-else description="暂无评价数据" :image-size="70" :style="{ height: chartHeightSecondary }" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 自定义首页抽屉 -->
    <el-drawer
      v-model="customDrawer"
      title="自定义首页布局"
      size="360px"
      append-to-body
    >
      <div class="custom-panel">
        <div class="custom-block">
          <div class="custom-block-title">顶部欢迎横幅</div>
          <div class="custom-row">
            <span>显示问候语与今日摘要</span>
            <el-switch v-model="showBanner" @change="savePrefs" />
          </div>
        </div>

        <div class="custom-block">
          <div class="custom-block-title">布局密度</div>
          <el-radio-group v-model="density" size="default" style="width: 100%" @change="savePrefs">
            <el-radio-button value="comfortable">舒展模式</el-radio-button>
            <el-radio-button value="compact">紧凑模式</el-radio-button>
          </el-radio-group>
        </div>

        <div class="custom-block">
          <div class="custom-block-head">
            <span class="custom-block-title" style="margin: 0">模块显示与顺序</span>
            <span class="custom-tip">可开关或上下调整</span>
          </div>
          <div class="section-list">
            <div v-for="(sec, idx) in sections" :key="sec.id" class="section-item">
              <el-switch v-model="sec.visible" size="small" @change="savePrefs" />
              <span class="section-name" :class="{ muted: !sec.visible }">{{ sec.label }}</span>
              <div class="section-sort">
                <el-button
                  text
                  circle
                  size="small"
                  :icon="Top"
                  :disabled="idx === 0"
                  title="上移"
                  @click="moveSection(idx, -1)"
                />
                <el-button
                  text
                  circle
                  size="small"
                  :icon="Bottom"
                  :disabled="idx === sections.length - 1"
                  title="下移"
                  @click="moveSection(idx, 1)"
                />
              </div>
            </div>
          </div>
        </div>

        <div class="custom-footer">
          <el-button plain style="width: 100%" @click="resetPrefs">恢复默认布局</el-button>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, computed, markRaw, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  UserFilled,
  DocumentCopy,
  User,
  Star,
  ArrowRight,
  Refresh,
  Operation,
  Top,
  Bottom,
  Goods,
  Bell,
  OfficeBuilding,
  Collection,
  List,
  ChatDotRound
} from '@element-plus/icons-vue'
import ChartBox from '../components/ChartBox.vue'
import { getAuth } from '../auth'
import {
  getOrderList,
  getUserList,
  getProviderList,
  getProviderByStatus,
  getEvaluations,
  getServiceAuditList,
  getAnnouncements
} from '../api'

const router = useRouter()
const auth = getAuth()

/* ==================== 个性化布局配置（单个模块独立开关，本地持久化） ==================== */
const PREF_KEY = 'care_admin_dashboard_prefs_v2'
const DEFAULT_SECTIONS = () => [
  { id: 'kpi', label: '核心指标卡片', span: 24, visible: true },
  { id: 'quick', label: '快捷功能导航', span: 24, visible: true },
  { id: 'orders', label: '最近工单', span: 16, visible: true },
  { id: 'todos', label: '待办事项', span: 8, visible: true },
  { id: 'trend', label: '工单与营收趋势', span: 16, visible: true },
  { id: 'status', label: '工单状态占比', span: 8, visible: true },
  { id: 'service', label: '热门服务 TOP5', span: 12, visible: true },
  { id: 'score', label: '服务满意度分布', span: 12, visible: true }
]

const customDrawer = ref(false)
const showBanner = ref(true)
const density = ref('comfortable')
const sections = ref(DEFAULT_SECTIONS())

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREF_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (typeof parsed.showBanner === 'boolean') showBanner.value = parsed.showBanner
    if (parsed.density === 'compact' || parsed.density === 'comfortable') density.value = parsed.density
    if (Array.isArray(parsed.sections)) {
      const defaults = DEFAULT_SECTIONS()
      const map = new Map(parsed.sections.map(s => [s.id, s]))
      const ordered = []
      parsed.sections.forEach(s => {
        const def = defaults.find(d => d.id === s.id)
        if (def) ordered.push({ ...def, visible: s.visible !== false })
      })
      defaults.forEach(d => {
        if (!map.has(d.id)) ordered.push(d)
      })
      sections.value = ordered
    }
  } catch (e) {
    // 忽略损坏的本地配置
  }
}

function savePrefs() {
  try {
    localStorage.setItem(
      PREF_KEY,
      JSON.stringify({
        showBanner: showBanner.value,
        density: density.value,
        sections: sections.value.map(({ id, visible }) => ({ id, visible }))
      })
    )
  } catch (e) {
    // ignore
  }
}

function moveSection(idx, delta) {
  const target = idx + delta
  if (target < 0 || target >= sections.value.length) return
  const list = [...sections.value]
  const [item] = list.splice(idx, 1)
  list.splice(target, 0, item)
  sections.value = list
  savePrefs()
}

function resetPrefs() {
  showBanner.value = true
  density.value = 'comfortable'
  sections.value = DEFAULT_SECTIONS()
  savePrefs()
  ElMessage.success('已恢复默认首页布局')
}

/** 按顺序贪心排入 24 栅格行；若某行因关闭相邻卡片而不足 24 栅格，自动补满避免留白 */
const packedWidgets = computed(() => {
  const visible = sections.value.filter(s => s.visible)
  const rows = []
  let cur = []
  let sum = 0
  for (const item of visible) {
    if (sum + item.span > 24 && cur.length) {
      rows.push(cur)
      cur = []
      sum = 0
    }
    cur.push(item)
    sum += item.span
    if (sum === 24) {
      rows.push(cur)
      cur = []
      sum = 0
    }
  }
  if (cur.length) rows.push(cur)

  const out = []
  for (const row of rows) {
    const rowSum = row.reduce((s, x) => s + x.span, 0)
    if (rowSum === 24) {
      row.forEach(x => out.push({ ...x, effectiveSpan: x.span }))
    } else if (row.length === 1) {
      out.push({ ...row[0], effectiveSpan: 24 })
    } else {
      let used = 0
      row.forEach((x, idx) => {
        const sp = idx === row.length - 1 ? 24 - used : Math.max(6, Math.round((x.span / rowSum) * 24))
        used += sp
        out.push({ ...x, effectiveSpan: sp })
      })
    }
  }
  return out
})
const spanOf = (id) => packedWidgets.value.find(w => w.id === id)?.effectiveSpan || 12
const gridGutter = computed(() => (density.value === 'compact' ? 14 : 20))
const chartHeightPrimary = computed(() => (density.value === 'compact' ? '224px' : '256px'))
const chartHeightSecondary = computed(() => (density.value === 'compact' ? '206px' : '232px'))

/* ==================== 问候与快捷入口 ==================== */
const userName = computed(() => auth?.realName || '平台管理员')
const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 6) return '夜深了'
  if (h < 12) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})
const todayDisplay = computed(() => {
  const d = new Date()
  const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${weeks[d.getDay()]}`
})

const quickActions = [
  { label: '工单调度', desc: '派单与进度跟踪', to: '/admin/workorders', icon: markRaw(List), bg: '#ccfbf1', color: '#0d9488' },
  { label: '服务商审核', desc: '入驻资质审批', to: '/admin/provider-audit', icon: markRaw(User), bg: '#fef3c7', color: '#d97706' },
  { label: '服务上架', desc: '审核新增服务项', to: '/admin/service-audit', icon: markRaw(Goods), bg: '#e0f2fe', color: '#0284c7' },
  { label: '质量监管', desc: '服务规范与督查', to: '/admin/quality', icon: markRaw(Collection), bg: '#ede9fe', color: '#7c3aed' },
  { label: '评价跟进', desc: '满意度与回访', to: '/admin/evaluations', icon: markRaw(ChatDotRound), bg: '#dcfce7', color: '#16a34a' },
  { label: '社区与公告', desc: '通知发布管理', to: '/admin/announcements', icon: markRaw(Bell), bg: '#fce7f3', color: '#db2777' }
]

/* ==================== 数据源 ==================== */
const refreshing = ref(false)
const loadingOrders = ref(false)
const loadingTodos = ref(true)
const recentWorkorders = ref([])
const todoList = ref([])

const users = ref([])
const orders = ref([])
const evaluations = ref([])
const pendingProviders = ref([])
const pendingServices = ref([])
const announcements = ref([])
const providers = ref([])

/* ==================== 通用 ==================== */
const statusMap = {
  0: { text: '待分配', type: 'warning', color: '#f59e0b' },
  1: { text: '待接单', type: 'warning', color: '#fbbf24' },
  2: { text: '已派单', type: 'primary', color: '#0ea5e9' },
  3: { text: '服务中', type: 'primary', color: '#6366f1' },
  4: { text: '待评价', type: 'warning', color: '#a855f7' },
  5: { text: '已完成', type: 'success', color: '#16a34a' },
  6: { text: '已取消', type: 'info', color: '#a8a29e' }
}
const statusText = (status) => statusMap[status]?.text || '未知'
const statusType = (status) => statusMap[status]?.type || 'info'

function pad(n) {
  return String(n).padStart(2, '0')
}

function dateStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function lastDays(n) {
  const out = []
  const base = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base)
    d.setDate(base.getDate() - i)
    out.push(dateStr(d))
  }
  return out
}

function lastMonths(n) {
  const out = []
  const base = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1)
    out.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`)
  }
  return out
}

const dayOf = (order) => String(order.appointmentDate || '').slice(0, 10)

/* ==================== KPI ==================== */
const elderlyCount = computed(() => users.value.filter(u => u.role === 1).length)
const familyCount = computed(() => users.value.filter(u => u.role === 2).length)
const todayStr = computed(() => dateStr(new Date()))
const yesterdayStr = computed(() => {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return dateStr(d)
})

const todayOrders = computed(() => orders.value.filter(o => dayOf(o) === todayStr.value).length)
const yesterdayOrders = computed(() => orders.value.filter(o => dayOf(o) === yesterdayStr.value).length)

const ratedList = computed(() => evaluations.value.filter(e => e.rating > 0))
const ratedCount = computed(() => ratedList.value.length)
const avgScore = computed(() => {
  if (!ratedCount.value) return '--'
  return (ratedList.value.reduce((s, e) => s + e.rating, 0) / ratedCount.value).toFixed(1)
})

const statCards = computed(() => {
  const diff = todayOrders.value - yesterdayOrders.value
  const diffText = diff === 0 ? '与昨日持平' : diff > 0 ? `较昨日 +${diff} 单` : `较昨日 ${diff} 单`
  return [
    {
      key: 'elderly',
      label: '注册长者',
      value: elderlyCount.value,
      unit: '人',
      chip: `${familyCount.value} 位家属`,
      foot: `服务商 ${providers.value.length} 家 · 用户共 ${users.value.length} 个`,
      icon: markRaw(UserFilled),
      bg: '#ccfbf1',
      iconBg: 'linear-gradient(135deg, #ccfbf1 0%, #99f6e4 100%)',
      color: '#0d9488',
      to: '/admin/users'
    },
    {
      key: 'orders',
      label: '今日工单',
      value: todayOrders.value,
      unit: '单',
      chip: diffText,
      foot: `累计工单 ${orders.value.length} 单`,
      icon: markRaw(DocumentCopy),
      bg: '#e0f2fe',
      iconBg: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)',
      color: '#0284c7',
      to: '/admin/workorders'
    },
    {
      key: 'providers',
      label: '待审服务商',
      value: pendingProviders.value.length,
      unit: '家',
      chip: `服务待审 ${pendingServices.value.length}`,
      foot: `公告待审 ${announcements.value.filter(a => a.status === 0).length} 条`,
      icon: markRaw(OfficeBuilding),
      bg: '#fef3c7',
      iconBg: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
      color: '#d97706',
      to: '/admin/provider-audit'
    },
    {
      key: 'score',
      label: '服务平均分',
      value: avgScore.value,
      unit: '分',
      chip: `${ratedCount.value} 条评价`,
      foot: `差评待跟进 ${evaluations.value.filter(e => e.rating > 0 && e.rating <= 2).length} 条`,
      icon: markRaw(Star),
      bg: '#dcfce7',
      iconBg: 'linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)',
      color: '#16a34a',
      to: '/admin/evaluations'
    }
  ]
})

/* ==================== 图表数据 ==================== */
const chartAxisColor = '#a8a29e'
const chartSplitColor = '#f5f5f4'
const tooltipStyle = {
  backgroundColor: 'rgba(28,25,23,0.92)',
  borderWidth: 0,
  padding: [10, 14],
  textStyle: { color: '#fff', fontSize: 12 }
}

const trendRange = ref('7d')

const trendData = computed(() => {
  const sumIncome = (list) =>
    list.filter(o => o.status !== 6).reduce((s, o) => s + Number(o.amount || o.unitPrice || 0), 0)

  if (trendRange.value === '6m') {
    return lastMonths(6).map(m => {
      const list = orders.value.filter(o => String(o.appointmentDate || '').startsWith(m))
      return { label: m.slice(2), total: list.length, income: sumIncome(list) }
    })
  }
  return lastDays(7).map(d => {
    const list = orders.value.filter(o => dayOf(o) === d)
    return { label: d.slice(5), total: list.length, income: sumIncome(list) }
  })
})

const trendOption = computed(() => ({
  grid: { left: 8, right: 12, top: 42, bottom: 4, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, ...tooltipStyle },
  legend: {
    right: 0,
    top: 0,
    icon: 'roundRect',
    itemWidth: 10,
    itemHeight: 10,
    textStyle: { color: '#78716c', fontSize: 12 }
  },
  xAxis: {
    type: 'category',
    data: trendData.value.map(t => t.label),
    axisTick: { show: false },
    axisLine: { lineStyle: { color: '#e7e5e4' } },
    axisLabel: { color: chartAxisColor, fontSize: 11 }
  },
  yAxis: [
    {
      type: 'value',
      name: '单',
      nameTextStyle: { color: '#a8a29e', fontSize: 11 },
      minInterval: 1,
      splitLine: { lineStyle: { color: chartSplitColor, type: 'dashed' } },
      axisLabel: { color: chartAxisColor, fontSize: 11 }
    },
    {
      type: 'value',
      name: '元',
      nameTextStyle: { color: '#a8a29e', fontSize: 11 },
      splitLine: { show: false },
      axisLabel: { color: chartAxisColor, fontSize: 11 }
    }
  ],
  series: [
    {
      name: '订单量',
      type: 'bar',
      barWidth: trendRange.value === '6m' ? 22 : 18,
      itemStyle: {
        borderRadius: [7, 7, 0, 0],
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: '#14b8a6' },
            { offset: 1, color: '#ccfbf1' }
          ]
        }
      },
      data: trendData.value.map(t => t.total)
    },
    {
      name: '服务金额',
      type: 'line',
      yAxisIndex: 1,
      smooth: 0.3,
      symbol: 'circle',
      symbolSize: 7,
      itemStyle: { color: '#f59e0b', borderColor: '#fff', borderWidth: 2 },
      lineStyle: { width: 2.5, color: '#f59e0b' },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(245,158,11,0.22)' },
            { offset: 1, color: 'rgba(245,158,11,0.01)' }
          ]
        }
      },
      data: trendData.value.map(t => Number(t.income.toFixed(2)))
    }
  ]
}))

const statusData = computed(() => {
  const counts = {}
  orders.value.forEach(o => {
    counts[o.status] = (counts[o.status] || 0) + 1
  })
  return Object.keys(counts)
    .map(k => Number(k))
    .sort((a, b) => a - b)
    .map(k => ({ name: statusText(k), value: counts[k], color: statusMap[k]?.color || '#a8a29e' }))
})

const statusOption = computed(() => ({
  title: {
    text: String(orders.value.length),
    subtext: '总工单',
    left: '50%',
    top: '32%',
    textAlign: 'center',
    textStyle: { color: '#1c1917', fontSize: 22, fontWeight: 700 },
    subtextStyle: { color: '#a8a29e', fontSize: 11 }
  },
  tooltip: { trigger: 'item', formatter: '{b}：{c} 单（{d}%）', ...tooltipStyle },
  legend: {
    bottom: 0,
    icon: 'circle',
    itemWidth: 8,
    itemHeight: 8,
    itemGap: 12,
    textStyle: { color: '#78716c', fontSize: 12 }
  },
  series: [
    {
      type: 'pie',
      radius: ['50%', '72%'],
      center: ['50%', '43%'],
      avoidLabelOverlap: true,
      itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
      label: { show: false },
      labelLine: { show: false },
      emphasis: { scaleSize: 6 },
      data: statusData.value.map(s => ({
        name: s.name,
        value: s.value,
        itemStyle: { color: s.color }
      }))
    }
  ]
}))

const topServices = computed(() => {
  const map = new Map()
  orders.value.forEach(o => {
    const name = o.serviceName || '未命名服务'
    const cur = map.get(name) || { name, count: 0, income: 0 }
    cur.count += 1
    cur.income += Number(o.unitPrice || 0)
    map.set(name, cur)
  })
  return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 5)
})

const serviceOption = computed(() => {
  const list = [...topServices.value].reverse()
  return {
    grid: { left: 6, right: 36, top: 12, bottom: 4, containLabel: true },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: '{b}<br/>订单 {c} 单',
      ...tooltipStyle
    },
    xAxis: {
      type: 'value',
      minInterval: 1,
      splitLine: { lineStyle: { color: chartSplitColor, type: 'dashed' } },
      axisLabel: { color: chartAxisColor, fontSize: 11 }
    },
    yAxis: {
      type: 'category',
      data: list.map(s => s.name),
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: { color: '#57534e', fontSize: 12 }
    },
    series: [
      {
        type: 'bar',
        barWidth: 14,
        itemStyle: {
          borderRadius: [0, 7, 7, 0],
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 1, y2: 0,
            colorStops: [
              { offset: 0, color: '#99f6e4' },
              { offset: 1, color: '#0d9488' }
            ]
          }
        },
        label: { show: true, position: 'right', color: '#78716c', fontSize: 12 },
        data: list.map(s => s.count)
      }
    ]
  }
})

const scoreData = computed(() => {
  const stars = [5, 4, 3, 2, 1]
  const colors = { 5: '#16a34a', 4: '#4ade80', 3: '#f59e0b', 2: '#fb923c', 1: '#ef4444' }
  return stars.map(s => ({
    name: `${s} 星`,
    value: ratedList.value.filter(e => e.rating === s).length,
    color: colors[s]
  }))
})

const scoreOption = computed(() => {
  const wide = spanOf('score') >= 18
  const cx = wide ? '42%' : '32%'
  return {
    title: {
      text: avgScore.value,
      subtext: '平均评分',
      left: cx,
      top: '40%',
      textAlign: 'center',
      textStyle: { color: '#16a34a', fontSize: 26, fontWeight: 700 },
      subtextStyle: { color: '#a8a29e', fontSize: 12 }
    },
    tooltip: { trigger: 'item', formatter: '{b}：{c} 条（{d}%）', ...tooltipStyle },
    legend: {
      orient: 'vertical',
      right: wide ? '18%' : 8,
      top: 'center',
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      itemGap: 10,
      textStyle: { color: '#57534e', fontSize: 12 }
    },
    series: [
      {
        type: 'pie',
        radius: ['58%', '78%'],
        center: [cx, '50%'],
        itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
        label: { show: false },
        labelLine: { show: false },
        emphasis: { scaleSize: 6 },
        data: scoreData.value.map(s => ({
          name: s.name,
          value: s.value,
          itemStyle: { color: s.color }
        }))
      }
    ]
  }
})

/* ==================== 加载 ==================== */
async function loadStats() {
  const [userRes, orderRes, providerRes, evaluationRes, serviceAuditRes, announcementRes, allProviderRes] =
    await Promise.allSettled([
      getUserList(),
      getOrderList(),
      getProviderByStatus(0),
      getEvaluations(),
      getServiceAuditList(2),
      getAnnouncements(),
      getProviderList()
    ])

  const pick = (r) => (r.status === 'fulfilled' && r.value.data.code === 200 ? r.value.data.data || [] : null)

  const u = pick(userRes)
  const o = pick(orderRes)
  const pp = pick(providerRes)
  const ev = pick(evaluationRes)
  const ps = pick(serviceAuditRes)
  const an = pick(announcementRes)
  const ap = pick(allProviderRes)

  if (u) users.value = u
  if (o) orders.value = o
  if (pp) pendingProviders.value = pp
  if (ev) evaluations.value = ev
  if (ps) pendingServices.value = ps
  if (an) announcements.value = an
  if (ap) providers.value = ap

  const todos = []
  const pendingOrders = orders.value.filter(o => o.status === 0).length
  if (pendingOrders > 0) {
    todos.push({ id: 'orders', title: `${pendingOrders} 条工单待分配服务商`, time: '来自工单管理', color: '#dc2626', soft: '#fee2e2', to: '/admin/workorders' })
  }
  if (pendingProviders.value.length > 0) {
    todos.push({ id: 'providers', title: `${pendingProviders.value.length} 家服务商资质待审核`, time: '来自服务商审核', color: '#d97706', soft: '#fef3c7', to: '/admin/provider-audit' })
  }
  if (pendingServices.value.length > 0) {
    todos.push({ id: 'services', title: `${pendingServices.value.length} 个服务待上架审核`, time: '来自服务上架审核', color: '#0284c7', soft: '#e0f2fe', to: '/admin/service-audit' })
  }
  const pendingAnnouncements = announcements.value.filter(a => a.status === 0)
  if (pendingAnnouncements.length > 0) {
    const latest = pendingAnnouncements.reduce((a, b) =>
      (b.publishTime || b.createTime || '') > (a.publishTime || a.createTime || '') ? b : a
    )
    todos.push({ id: 'announcements', title: `${pendingAnnouncements.length} 条公告待审核`, time: `来自公告管理 · ${latest.title || ''}`, color: '#9333ea', soft: '#f3e8ff', to: '/admin/announcements' })
  }
  const badReviews = evaluations.value.filter(e => e.rating > 0 && e.rating <= 2).length
  if (badReviews > 0) {
    todos.push({ id: 'reviews', title: `${badReviews} 条差评需跟进`, time: '来自评价管理', color: '#0d9488', soft: '#ccfbf1', to: '/admin/evaluations' })
  }
  todoList.value = todos
  loadingTodos.value = false

  const failed = [userRes, orderRes, providerRes, evaluationRes, serviceAuditRes, announcementRes, allProviderRes]
    .filter(r => r.status === 'rejected')
  if (failed.length) ElMessage.warning('部分统计数据加载失败，请检查对应服务是否在线')
}

async function loadRecentWorkorders() {
  loadingOrders.value = true
  try {
    const res = await getOrderList()
    if (res.data.code === 200) {
      recentWorkorders.value = (res.data.data || []).slice(-6).reverse()
    }
  } catch (e) {
    ElMessage.error('加载最近工单失败')
  } finally {
    loadingOrders.value = false
  }
}

async function handleRefresh() {
  refreshing.value = true
  try {
    await Promise.all([loadRecentWorkorders(), loadStats()])
    ElMessage.success('首页数据已更新')
  } finally {
    refreshing.value = false
  }
}

onMounted(() => {
  loadPrefs()
  loadRecentWorkorders()
  loadStats()
})
</script>

<style scoped>
.dashboard-page {
  padding-bottom: 12px;
}

/* ===== 顶部欢迎横幅 ===== */
.hero-banner {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 22px 26px;
  margin-bottom: 20px;
  border-radius: 16px;
  background: linear-gradient(130deg, #0f766e 0%, #0d9488 52%, #14b8a6 100%);
  color: #ffffff;
  box-shadow: 0 12px 28px rgba(13, 148, 136, 0.22);
}

.hero-banner::before,
.hero-banner::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.hero-banner::before {
  width: 240px;
  height: 240px;
  right: -60px;
  top: -100px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0) 70%);
}

.hero-banner::after {
  width: 180px;
  height: 180px;
  right: 160px;
  bottom: -95px;
  background: radial-gradient(circle, rgba(253, 224, 71, 0.18) 0%, rgba(253, 224, 71, 0) 70%);
}

.hero-left {
  position: relative;
  z-index: 1;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(4px);
  font-size: 12px;
  font-weight: 500;
  margin-bottom: 8px;
}

.pulse-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #5eead4;
  box-shadow: 0 0 0 3px rgba(94, 234, 212, 0.28);
}

.hero-title {
  margin: 0 0 6px;
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 0.3px;
}

.hero-desc {
  margin: 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.88);
}

.hero-desc strong {
  color: #fef08a;
  font-weight: 700;
  margin: 0 2px;
}

.hero-actions {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.hero-btn {
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.32);
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
  backdrop-filter: blur(6px);
}

.hero-btn:hover {
  background: rgba(255, 255, 255, 0.24);
  border-color: rgba(255, 255, 255, 0.5);
  color: #ffffff;
}

.hero-btn.primary {
  background: #ffffff;
  color: #0f766e;
  border-color: #ffffff;
  font-weight: 600;
}

.hero-btn.primary:hover {
  background: #f0fdfa;
  color: #0d9488;
}

/* 隐藏横幅时的迷你工具条 */
.mini-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.mini-date {
  font-size: 13px;
  color: var(--care-text-secondary);
}

.mini-right {
  display: flex;
  gap: 8px;
}

/* ===== 间距与紧凑模式 ===== */
.widgets-row {
  display: flex;
  flex-wrap: wrap;
}

.widget-col {
  margin-bottom: 20px;
}

.stat-inner-row {
  margin-bottom: -20px;
}

.stat-inner-col {
  margin-bottom: 20px;
}

.dashboard-page.is-compact .hero-banner {
  padding: 16px 20px;
  margin-bottom: 14px;
}

.dashboard-page.is-compact .widget-col {
  margin-bottom: 14px;
}

.dashboard-page.is-compact .stat-inner-row {
  margin-bottom: -14px;
}

.dashboard-page.is-compact .stat-inner-col {
  margin-bottom: 14px;
}

.dashboard-page.is-compact .stat-card :deep(.el-card__body) {
  padding: 14px 16px 12px;
}

.dashboard-page.is-compact .stat-value {
  font-size: 26px;
}

/* ===== KPI 卡片 ===== */
.stat-card {
  position: relative;
  overflow: hidden;
  border-radius: 15px;
  cursor: pointer;
  border: 1px solid #efedeb;
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
}

.stat-card::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 3px;
  background: var(--card-accent, var(--care-primary));
  opacity: 0.75;
}

.stat-glow {
  position: absolute;
  right: -28px;
  top: -28px;
  width: 110px;
  height: 110px;
  border-radius: 50%;
  background: var(--card-soft, #ccfbf1);
  opacity: 0.45;
  filter: blur(18px);
  pointer-events: none;
}

.stat-card:hover {
  transform: translateY(-4px);
  border-color: rgba(13, 148, 136, 0.28);
}

.stat-card :deep(.el-card__body) {
  position: relative;
  padding: 18px 20px 15px;
}

.stat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-chip {
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
}

.stat-value {
  font-size: 30px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.5px;
  color: var(--care-text);
}

.stat-unit {
  font-size: 13px;
  font-weight: 500;
  color: var(--care-text-secondary);
  margin-left: 4px;
}

.stat-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--care-text-secondary);
  margin-top: 4px;
}

.stat-foot {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed #ebe8e5;
  font-size: 12px;
  color: #a8a29e;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.stat-foot span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-go {
  flex-shrink: 0;
  transition: transform 0.2s;
}

.stat-card:hover .stat-go {
  color: var(--card-accent, var(--care-primary));
  transform: translateX(3px);
}

/* ===== 快捷功能导航 ===== */
.quick-card :deep(.el-card__body) {
  padding: 14px 18px;
}

.quick-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
}

.quick-item {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #fafaf9;
  border: 1px solid transparent;
  cursor: pointer;
  transition: all 0.2s ease;
}

.quick-item:hover {
  background: #ffffff;
  border-color: var(--care-primary-lighter);
  box-shadow: 0 6px 16px rgba(13, 148, 136, 0.08);
  transform: translateY(-2px);
}

.quick-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.quick-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.quick-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--care-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.quick-sub {
  font-size: 11.5px;
  color: #a8a29e;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ===== 图表与列表卡片 ===== */
.chart-card,
.table-card,
.todo-card {
  border-radius: 15px;
  height: 100%;
}

.chart-card :deep(.el-card__header),
.table-card :deep(.el-card__header),
.todo-card :deep(.el-card__header) {
  padding: 14px 18px;
}

.chart-card :deep(.el-card__body) {
  padding: 8px 14px 12px;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.card-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.title-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--care-text);
}

.card-sub {
  font-size: 12px;
  color: #a8a29e;
  font-weight: 400;
}

.mono-no {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  color: #44403c;
}

.time-text {
  font-size: 12.5px;
  color: #78716c;
}

/* ===== 待办 ===== */
.todo-count {
  min-width: 22px;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  background: #fee2e2;
  color: #dc2626;
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.todo-count.zero {
  background: #dcfce7;
  color: #16a34a;
}

.todo-list {
  list-style: none;
  padding: 0;
  margin: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.todo-card :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
}

.todo-item {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 10px;
  background: #fafaf9;
  cursor: pointer;
  transition: all 0.18s ease;
  border-radius: 10px;
  border: 1px solid transparent;
}

.todo-item:hover {
  background: #ffffff;
  border-color: #e7e5e4;
  box-shadow: 0 4px 12px rgba(28, 25, 23, 0.04);
}

.todo-item:hover .todo-title {
  color: var(--care-primary);
}

.todo-item:hover .todo-arrow {
  opacity: 1;
  transform: translateX(2px);
}

.todo-badge {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.todo-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.todo-body {
  flex: 1;
  min-width: 0;
}

.todo-title {
  font-size: 13.5px;
  font-weight: 500;
  margin: 0 0 2px;
  transition: color 0.15s;
}

.todo-time {
  font-size: 12px;
  color: var(--care-text-secondary);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.todo-arrow {
  color: #a8a29e;
  opacity: 0.4;
  transition: opacity 0.15s, transform 0.15s;
}

.todo-empty {
  margin: auto;
  padding: 24px 0;
  text-align: center;
  font-size: 13px;
  color: var(--care-text-secondary);
}

.empty-badge {
  width: 40px;
  height: 40px;
  margin: 0 auto 8px;
  border-radius: 50%;
  background: #dcfce7;
  color: #16a34a;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* ===== 自定义首页抽屉 ===== */
.custom-panel {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.custom-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.custom-block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.custom-block-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--care-text);
}

.custom-tip {
  font-size: 12px;
  color: #a8a29e;
}

.custom-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13.5px;
  color: #57534e;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fafaf9;
}

.section-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 10px;
  background: #fafaf9;
  border: 1px solid #f0eeec;
}

.section-name {
  flex: 1;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--care-text);
}

.section-name.muted {
  color: #a8a29e;
  text-decoration: line-through;
}

.section-sort {
  display: flex;
  gap: 2px;
}

.custom-footer {
  padding-top: 8px;
  border-top: 1px solid #f0eeec;
}

/* ===== 响应式 ===== */
@media (max-width: 1200px) {
  .quick-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .hero-banner {
    flex-direction: column;
    align-items: flex-start;
    padding: 18px;
  }
  .hero-actions {
    width: 100%;
  }
  .hero-actions .el-button {
    flex: 1;
  }
  .quick-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
