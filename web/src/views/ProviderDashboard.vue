<template>
  <div class="provider-dashboard-page" :class="{ 'is-compact': density === 'compact' }">
    <!-- 顶部欢迎横幅 -->
    <div v-if="showBanner" class="hero-banner">
      <div class="hero-left">
        <div class="hero-badge">
          <span class="pulse-dot"></span>
          <span>服务商实时工作台</span>
        </div>
        <h2 class="hero-title">{{ greeting }}，{{ providerName }}</h2>
        <p class="hero-desc">
          {{ todayDisplay }} · 今日预约
          <strong>{{ todays.length }}</strong> 单，当前有
          <strong>{{ unassignedCount }}</strong> 单待派单
        </p>
      </div>
      <div class="hero-actions">
        <el-button class="hero-btn" :icon="Refresh" :loading="loadingTasks" @click="handleRefresh">
          刷新数据
        </el-button>
        <el-button class="hero-btn primary" :icon="Operation" @click="customDrawer = true">
          自定义首页
        </el-button>
      </div>
    </div>

    <div v-else class="mini-toolbar">
      <span class="mini-date">{{ todayDisplay }}</span>
      <div class="mini-right">
        <el-button size="small" :icon="Refresh" :loading="loadingTasks" @click="handleRefresh">刷新</el-button>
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
        <!-- 1. KPI -->
        <el-row v-if="sec.id === 'kpi'" :gutter="gridGutter" class="stat-inner-row">
          <el-col :xs="24" :sm="12" :lg="6" v-for="item in statCards" :key="item.key" class="stat-inner-col">
            <el-card
              shadow="hover"
              class="stat-card"
              :style="{ '--card-accent': item.color, '--card-soft': item.bg }"
              @click="item.to && router.push(item.to)"
            >
              <div class="stat-glow"></div>
              <div class="stat-top">
                <div class="stat-icon" :style="{ background: item.iconBg, color: item.color }">
                  <el-icon :size="20"><component :is="item.icon" /></el-icon>
                </div>
                <span class="stat-chip" :style="{ background: item.bg, color: item.color }">{{ item.chip }}</span>
              </div>
              <div class="stat-value" :style="{ color: item.valueColor || 'var(--care-text)' }">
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

        <!-- 2. 快捷功能导航 -->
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

        <!-- 3. 今日 / 明日任务（独立开关） -->
        <el-card v-else-if="sec.id === 'tasks'" shadow="hover" class="task-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #0d9488"></span>
                <span class="card-title">{{ dateMode === 'today' ? '今日任务排程' : '明日任务排程' }}</span>
              </div>
              <div class="head-right">
                <span class="card-sub">共 {{ displayTasks.length }} 单</span>
                <el-radio-group v-model="dateMode" size="small">
                  <el-radio-button value="today">今日</el-radio-button>
                  <el-radio-button value="tomorrow">明日</el-radio-button>
                </el-radio-group>
              </div>
            </div>
          </template>
          <el-table v-loading="loadingTasks" :data="displayTasks" stripe style="width: 100%">
            <el-table-column prop="appointmentTime" label="预约时段" width="90" align="center">
              <template #default="{ row }">
                <span class="time-pill">{{ row.appointmentTime || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="serviceName" label="服务项目" min-width="110" />
            <el-table-column label="单价" width="85" align="center">
              <template #default="{ row }">
                <span class="price-text">{{ row.unitPrice != null ? '¥' + row.unitPrice : '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="elderlyName" label="长者姓名" width="90" align="center" />
            <el-table-column prop="elderlyPhone" label="联系电话" width="125" align="center">
              <template #default="{ row }">{{ row.elderlyPhone || '-' }}</template>
            </el-table-column>
            <el-table-column prop="address" label="服务地址" min-width="150" show-overflow-tooltip />
            <el-table-column prop="staffName" label="服务人员" width="95" align="center">
              <template #default="{ row }">
                <span :class="{ 'unassigned-text': !row.staffName }">{{ row.staffName || '未派单' }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="staffPhone" label="人员电话" width="125" align="center">
              <template #default="{ row }">{{ row.staffPhone || '-' }}</template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="95" align="center">
              <template #default="{ row }">
                <el-tag :type="statusType(row.status)" effect="light" round>
                  {{ statusText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="95" align="center" fixed="right">
              <template #default="{ row }">
                <el-button
                  v-if="row.status === 0 || row.status === 1"
                  link
                  type="primary"
                  @click="openDispatchDialog(row)"
                >
                  派单
                </el-button>
                <el-button v-if="row.status === 2" link type="primary" @click="handleStart(row)">
                  开始服务
                </el-button>
                <el-button v-if="row.status === 3" link type="success" @click="handleComplete(row)">
                  完成
                </el-button>
                <span v-if="row.status === 4 || row.status === 5 || row.status === 6" class="op-none">无</span>
              </template>
            </el-table-column>
          </el-table>
        </el-card>

        <!-- 4. 经营与收入趋势（独立开关） -->
        <el-card v-else-if="sec.id === 'trend'" shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #14b8a6"></span>
                <span class="card-title">经营与收入趋势</span>
              </div>
              <el-radio-group v-model="trendRange" size="small">
                <el-radio-button value="7d">近 7 天</el-radio-button>
                <el-radio-button value="6m">近 6 个月</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <ChartBox :option="trendOption" :height="chartHeightPrimary" />
        </el-card>

        <!-- 5. 订单状态分布（独立开关） -->
        <el-card v-else-if="sec.id === 'status'" shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #6366f1"></span>
                <span class="card-title">订单状态分布</span>
              </div>
              <span class="card-sub">共 {{ allOrders.length }} 单</span>
            </div>
          </template>
          <ChartBox v-if="statusData.length" :option="statusOption" :height="chartHeightPrimary" />
          <el-empty v-else description="暂无订单" :image-size="70" :style="{ height: chartHeightPrimary }" />
        </el-card>

        <!-- 6. 热门服务项目 TOP5（独立开关） -->
        <el-card v-else-if="sec.id === 'service'" shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #0891b2"></span>
                <span class="card-title">热门服务项目 TOP5</span>
              </div>
              <span class="card-sub">按订单量排序</span>
            </div>
          </template>
          <ChartBox v-if="topServices.length" :option="serviceOption" :height="chartHeightSecondary" />
          <el-empty v-else description="暂无服务订单" :image-size="70" :style="{ height: chartHeightSecondary }" />
        </el-card>

        <!-- 7. 用户评分分布（独立开关） -->
        <el-card v-else-if="sec.id === 'score'" shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <div class="card-title-wrap">
                <span class="title-dot" style="background: #16a34a"></span>
                <span class="card-title">用户评分分布</span>
              </div>
              <span class="card-sub">共 {{ ratedCount }} 条评价</span>
            </div>
          </template>
          <ChartBox v-if="ratedCount" :option="scoreOption" :height="chartHeightSecondary" />
          <el-empty v-else description="暂无评价" :image-size="70" :style="{ height: chartHeightSecondary }" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 派单弹窗 -->
    <el-dialog v-model="dispatchDialogVisible" title="选择服务人员派单" width="500px">
      <div v-loading="staffLoading">
        <p class="dispatch-tip">工单号：{{ currentOrder?.orderNo }}</p>
        <el-form label-position="top">
          <el-form-item label="服务人员">
            <el-select
              v-model="selectedStaffId"
              placeholder="请选择服务人员"
              style="width: 100%"
              filterable
            >
              <el-option
                v-for="staff in staffOptions"
                :key="staff.id"
                :label="`${staff.name || '员工#' + staff.id}（${staffJobText(staff)}）`"
                :value="staff.id"
              />
            </el-select>
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="dispatchDialogVisible = false">取消</el-button>
        <el-button
          type="primary"
          :loading="dispatching"
          :disabled="!selectedStaffId"
          @click="handleDispatch"
        >
          确认派单
        </el-button>
      </template>
    </el-dialog>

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
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Calendar,
  Clock,
  Money,
  Star,
  ArrowRight,
  Refresh,
  Operation,
  Top,
  Bottom,
  Goods,
  DocumentCopy,
  User,
  Bell,
  LocationInformation
} from '@element-plus/icons-vue'
import ChartBox from '../components/ChartBox.vue'
import { getAuth } from '../auth'
import {
  getOrdersByProvider,
  getMyEvaluations,
  getStaffByProvider,
  dispatchOrder,
  startOrder,
  completeOrder,
  getServiceItems
} from '../api'

const router = useRouter()
const auth = getAuth()
const loadingTasks = ref(false)

/* ==================== 个性化布局配置（单个模块独立开关，本地持久化） ==================== */
const PREF_KEY = 'care_provider_dashboard_prefs_v2'
const DEFAULT_SECTIONS = () => [
  { id: 'kpi', label: '核心经营指标', span: 24, visible: true },
  { id: 'quick', label: '快捷工作入口', span: 24, visible: true },
  { id: 'tasks', label: '今日/明日任务排程', span: 24, visible: true },
  { id: 'trend', label: '经营与收入趋势', span: 16, visible: true },
  { id: 'status', label: '订单状态分布', span: 8, visible: true },
  { id: 'service', label: '热门服务项目 TOP5', span: 12, visible: true },
  { id: 'score', label: '用户评分分布', span: 12, visible: true }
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
    // ignore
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
const chartHeightPrimary = computed(() => (density.value === 'compact' ? '228px' : '260px'))
const chartHeightSecondary = computed(() => (density.value === 'compact' ? '206px' : '232px'))

/* ==================== 问候与快捷入口 ==================== */
const providerName = computed(() => auth?.orgName || auth?.realName || '服务商伙伴')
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
  { label: '我的工单', desc: '接单与派单管理', to: '/provider/workorders', icon: markRaw(DocumentCopy), bg: '#ccfbf1', color: '#0d9488' },
  { label: '服务管理', desc: '上架与维护项目', to: '/provider/services', icon: markRaw(Goods), bg: '#e0f2fe', color: '#0284c7' },
  { label: '人员排班', desc: '护理员档案调度', to: '/provider/staff', icon: markRaw(User), bg: '#fef3c7', color: '#d97706' },
  { label: '评价查看', desc: '长者满意度反馈', to: '/provider/evaluations', icon: markRaw(Star), bg: '#dcfce7', color: '#16a34a' },
  { label: '可服务社区', desc: '覆盖范围配置', to: '/provider/communities', icon: markRaw(LocationInformation), bg: '#ede9fe', color: '#7c3aed' },
  { label: '公告与账户', desc: '通知与资质资料', to: '/provider/announcements', icon: markRaw(Bell), bg: '#fce7f3', color: '#db2777' }
]

/* ==================== 数据 ==================== */
const allOrders = ref([])
const allEvaluations = ref([])

const dateMode = ref('today')

const displayTasks = computed(() => {
  const target = dateMode.value === 'tomorrow' ? tomorrowStr() : todayStr()
  return allOrders.value.filter(o => String(o.appointmentDate) === target)
})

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

function pad(x) {
  return String(x).padStart(2, '0')
}

function dateStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function todayStr() {
  return dateStr(new Date())
}

function thisMonthStr() {
  return todayStr().slice(0, 7)
}

function tomorrowStr() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return dateStr(d)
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

function getProviderId() {
  const a = getAuth()
  if (!a) return null
  return a.providerId || a.id
}

const money = (n) =>
  '¥' + Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/* ==================== KPI ==================== */
const todays = computed(() => allOrders.value.filter(o => String(o.appointmentDate) === todayStr()))
const tomorrows = computed(() => allOrders.value.filter(o => String(o.appointmentDate) === tomorrowStr()))
const monthOrders = computed(() =>
  allOrders.value.filter(o => String(o.appointmentDate || '').startsWith(thisMonthStr()))
)
const monthIncome = computed(() =>
  monthOrders.value
    .filter(o => o.status === 4 || o.status === 5)
    .reduce((s, o) => s + Number(o.unitPrice || 0), 0)
)
const totalIncome = computed(() =>
  allOrders.value
    .filter(o => o.status === 4 || o.status === 5)
    .reduce((s, o) => s + Number(o.unitPrice || 0), 0)
)
const ongoingCount = computed(() => allOrders.value.filter(o => o.status === 2 || o.status === 3).length)
const unassignedCount = computed(() => allOrders.value.filter(o => o.status === 0 || o.status === 1).length)

const ratedList = computed(() => allEvaluations.value.filter(e => e.rating > 0))
const ratedCount = computed(() => ratedList.value.length)
const avgScore = computed(() => {
  if (!ratedCount.value) return '--'
  return (ratedList.value.reduce((s, e) => s + e.rating, 0) / ratedCount.value).toFixed(1)
})
const goodRate = computed(() => {
  if (!ratedCount.value) return '--'
  return Math.round((ratedList.value.filter(e => e.rating >= 4).length / ratedCount.value) * 100) + '%'
})

const statCards = computed(() => [
  {
    key: 'today',
    label: '今日订单',
    value: todays.value.length,
    unit: '单',
    chip: `明日 ${tomorrows.value.length} 单`,
    foot: `累计接单 ${allOrders.value.length} 单`,
    icon: markRaw(Calendar),
    bg: '#ccfbf1',
    iconBg: 'linear-gradient(135deg, #ccfbf1 0%, #99f6e4 100%)',
    color: '#0d9488',
    to: '/provider/workorders'
  },
  {
    key: 'pending',
    label: '待服务工单',
    value: todays.value.filter(o => o.status === 1 || o.status === 2 || o.status === 3).length,
    unit: '单',
    chip: `服务中 ${ongoingCount.value} 单`,
    foot: `待派单 ${unassignedCount.value} 单`,
    icon: markRaw(Clock),
    bg: '#fef3c7',
    iconBg: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
    color: '#d97706',
    to: '/provider/workorders'
  },
  {
    key: 'income',
    label: '本月营收',
    value: money(monthIncome.value),
    chip: `本月 ${monthOrders.value.length} 单`,
    foot: `累计营收 ${money(totalIncome.value)}`,
    icon: markRaw(Money),
    bg: '#e0f2fe',
    iconBg: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)',
    color: '#0284c7',
    to: '/provider/account'
  },
  {
    key: 'score',
    label: '综合评分',
    value: avgScore.value,
    unit: '分',
    chip: `${ratedCount.value} 条评价`,
    foot: `好评率 ${goodRate.value}`,
    icon: markRaw(Star),
    bg: '#dcfce7',
    iconBg: 'linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)',
    color: '#16a34a',
    valueColor: '#16a34a',
    to: '/provider/evaluations'
  }
])

/* ==================== 图表 ==================== */
const axisLabel = { color: '#a8a29e', fontSize: 11 }
const splitLine = { lineStyle: { color: '#f5f5f4', type: 'dashed' } }
const tooltipStyle = {
  backgroundColor: 'rgba(28,25,23,0.92)',
  borderWidth: 0,
  padding: [10, 14],
  textStyle: { color: '#fff', fontSize: 12 }
}

const trendRange = ref('6m')

const trendStats = computed(() => {
  if (trendRange.value === '7d') {
    return lastDays(7).map(d => {
      const list = allOrders.value.filter(o => String(o.appointmentDate || '').slice(0, 10) === d)
      const income = list
        .filter(o => o.status === 4 || o.status === 5)
        .reduce((s, o) => s + Number(o.unitPrice || 0), 0)
      return { label: d.slice(5), count: list.length, income }
    })
  }
  return lastMonths(6).map(m => {
    const list = allOrders.value.filter(o => String(o.appointmentDate || '').startsWith(m))
    const income = list
      .filter(o => o.status === 4 || o.status === 5)
      .reduce((s, o) => s + Number(o.unitPrice || 0), 0)
    return { label: m.slice(2), count: list.length, income }
  })
})

const trendOption = computed(() => ({
  grid: { left: 8, right: 12, top: 46, bottom: 4, containLabel: true },
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    ...tooltipStyle
  },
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
    data: trendStats.value.map(m => m.label),
    axisTick: { show: false },
    axisLine: { lineStyle: { color: '#e7e5e4' } },
    axisLabel
  },
  yAxis: [
    {
      type: 'value',
      name: '单',
      nameGap: 12,
      nameTextStyle: { color: '#a8a29e', fontSize: 11 },
      minInterval: 1,
      splitLine,
      axisLabel
    },
    {
      type: 'value',
      name: '元',
      nameGap: 12,
      nameTextStyle: { color: '#a8a29e', fontSize: 11 },
      splitLine: { show: false },
      axisLabel
    }
  ],
  series: [
    {
      name: '订单量',
      type: 'bar',
      barWidth: trendRange.value === '6m' ? 20 : 18,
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
      data: trendStats.value.map(m => m.count)
    },
    {
      name: '收入',
      type: 'line',
      yAxisIndex: 1,
      smooth: 0.3,
      symbol: 'circle',
      symbolSize: 7,
      lineStyle: { width: 2.5, color: '#f59e0b' },
      itemStyle: { color: '#f59e0b', borderColor: '#fff', borderWidth: 2 },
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
      data: trendStats.value.map(m => Number(m.income.toFixed(2)))
    }
  ]
}))

const statusData = computed(() => {
  const counts = {}
  allOrders.value.forEach(o => {
    counts[o.status] = (counts[o.status] || 0) + 1
  })
  return Object.keys(counts)
    .map(Number)
    .sort((a, b) => a - b)
    .map(k => ({ name: statusText(k), value: counts[k], color: statusMap[k]?.color || '#a8a29e' }))
})

const statusOption = computed(() => {
  const wide = spanOf('status') >= 18
  const cx = wide ? '42%' : '36%'
  return {
    title: {
      text: String(allOrders.value.length),
      subtext: '总订单',
      left: cx,
      top: '38%',
      textAlign: 'center',
      textStyle: { color: '#1c1917', fontSize: 22, fontWeight: 700 },
      subtextStyle: { color: '#a8a29e', fontSize: 11 }
    },
    tooltip: { trigger: 'item', formatter: '{b}：{c} 单（{d}%）', ...tooltipStyle },
    legend: {
      orient: 'vertical',
      right: wide ? '18%' : 4,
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
        radius: ['52%', '74%'],
        center: [cx, '50%'],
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
  }
})

const topServices = computed(() => {
  const map = new Map()
  allOrders.value.forEach(o => {
    const name = o.serviceName || '未命名服务'
    map.set(name, (map.get(name) || 0) + 1)
  })
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
})

const serviceOption = computed(() => {
  const list = [...topServices.value].reverse()
  return {
    grid: { left: 6, right: 44, top: 10, bottom: 4, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}<br/>订单 {c} 单', ...tooltipStyle },
    xAxis: { type: 'value', minInterval: 1, splitLine, axisLabel },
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
  const colors = { 5: '#16a34a', 4: '#4ade80', 3: '#f59e0b', 2: '#fb923c', 1: '#ef4444' }
  return [5, 4, 3, 2, 1].map(s => ({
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
      subtext: '综合评分',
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

/* ==================== 派单 ==================== */
const dispatchDialogVisible = ref(false)
const staffLoading = ref(false)
const dispatching = ref(false)
const staffOptions = ref([])
const selectedStaffId = ref(null)
const currentOrder = ref(null)
const serviceItemMap = ref({})

function staffJobText(staff) {
  if (!staff.jobTitle) return '未填岗位'
  const names = String(staff.jobTitle)
    .split(',')
    .map(id => serviceItemMap.value[id.trim()])
    .filter(Boolean)
  return names.length > 0 ? names.join('、') : staff.jobTitle
}

async function openDispatchDialog(row) {
  currentOrder.value = row
  selectedStaffId.value = null
  dispatchDialogVisible.value = true
  staffLoading.value = true
  try {
    const [staffRes, itemRes] = await Promise.allSettled([
      getStaffByProvider(getProviderId()),
      getServiceItems()
    ])
    if (staffRes.status === 'fulfilled' && staffRes.value.data.code === 200) {
      staffOptions.value = staffRes.value.data.data || []
      if (!staffOptions.value.length) ElMessage.warning('暂无可派单的服务人员')
    } else {
      ElMessage.error('加载服务人员失败')
    }
    if (itemRes.status === 'fulfilled' && itemRes.value.data.code === 200) {
      const map = {}
      for (const item of itemRes.value.data.data || []) map[item.id] = item.name
      serviceItemMap.value = map
    }
  } finally {
    staffLoading.value = false
  }
}

async function handleDispatch() {
  if (!currentOrder.value || !selectedStaffId.value) return
  dispatching.value = true
  try {
    const res = await dispatchOrder(currentOrder.value.id, selectedStaffId.value, getProviderId())
    if (res.data.code === 200) {
      ElMessage.success('派单成功')
      dispatchDialogVisible.value = false
      await loadTodayTasks()
    } else {
      ElMessage.error(res.data.message || '派单失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '派单失败')
  } finally {
    dispatching.value = false
  }
}

async function handleStart(row) {
  try {
    const res = await startOrder(row.id, getProviderId())
    if (res.data.code === 200) {
      ElMessage.success('已开始服务')
      await loadTodayTasks()
    } else {
      ElMessage.error(res.data.message || '操作失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '操作失败')
  }
}

async function handleComplete(row) {
  try {
    await ElMessageBox.confirm(
      `确认完成工单 ${row.orderNo || row.id} 吗？`,
      '完成确认',
      { confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }
  loadingTasks.value = true
  try {
    const res = await completeOrder(row.id, getProviderId())
    if (res.data.code === 200) {
      ElMessage.success('服务已完成，等待用户评价')
      await loadTodayTasks()
    } else {
      ElMessage.error(res.data.message || '完成工单失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '完成工单失败')
  } finally {
    loadingTasks.value = false
  }
}

/* ==================== 加载 ==================== */
async function loadTodayTasks() {
  const providerId = getProviderId()
  if (!providerId) return
  loadingTasks.value = true
  try {
    const [orderRes, evaluationRes] = await Promise.allSettled([
      getOrdersByProvider(providerId),
      getMyEvaluations()
    ])

    if (orderRes.status === 'fulfilled' && orderRes.value.data.code === 200) {
      allOrders.value = orderRes.value.data.data || []
    } else {
      ElMessage.error('加载订单数据失败')
    }

    if (evaluationRes.status === 'fulfilled' && evaluationRes.value.data.code === 200) {
      allEvaluations.value = evaluationRes.value.data.data || []
    }
  } catch (e) {
    ElMessage.error('加载今日任务失败')
  } finally {
    loadingTasks.value = false
  }
}

async function handleRefresh() {
  await loadTodayTasks()
  ElMessage.success('工作台数据已更新')
}

onMounted(() => {
  loadPrefs()
  loadTodayTasks()
})
</script>

<style scoped>
.provider-dashboard-page {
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

.provider-dashboard-page.is-compact .hero-banner {
  padding: 16px 20px;
  margin-bottom: 14px;
}

.provider-dashboard-page.is-compact .widget-col {
  margin-bottom: 14px;
}

.provider-dashboard-page.is-compact .stat-inner-row {
  margin-bottom: -14px;
}

.provider-dashboard-page.is-compact .stat-inner-col {
  margin-bottom: 14px;
}

.provider-dashboard-page.is-compact .stat-card :deep(.el-card__body) {
  padding: 14px 16px 12px;
}

.provider-dashboard-page.is-compact .stat-value {
  font-size: 25px;
}

/* ===== KPI ===== */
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
  font-size: 28px;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.5px;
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

/* ===== 图表卡片 ===== */
.chart-card,
.task-card {
  border-radius: 15px;
}

.chart-card {
  height: 100%;
}

.chart-card :deep(.el-card__header),
.task-card :deep(.el-card__header) {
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

.head-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.time-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--care-primary-soft);
  color: var(--care-primary-dark);
  font-weight: 600;
  font-size: 12.5px;
}

.price-text {
  font-weight: 600;
  color: #0f766e;
}

.unassigned-text {
  color: #d97706;
  font-weight: 500;
}

.op-none {
  font-size: 12px;
  color: var(--care-text-secondary, #a8a29e);
}

.dispatch-tip {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--care-text-secondary, #78716c);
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
