<template>
  <div class="provider-dashboard-page">
    <!-- KPI -->
    <el-row :gutter="20" class="stat-row">
      <el-col :xs="24" :sm="12" :lg="6" v-for="item in statCards" :key="item.key">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-top">
            <div class="stat-icon" :style="{ background: item.bg, color: item.color }">
              <el-icon :size="20"><component :is="item.icon" /></el-icon>
            </div>
            <span class="stat-chip" :style="{ background: item.bg, color: item.color }">{{ item.chip }}</span>
          </div>
          <div class="stat-value" :style="{ color: item.valueColor || 'var(--care-text)' }">
            {{ item.value }}<span v-if="item.unit" class="stat-unit">{{ item.unit }}</span>
          </div>
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-foot">{{ item.foot }}</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 今日 / 明日任务 -->
    <el-card shadow="hover" class="task-card">
      <template #header>
        <div class="card-head">
          <span class="card-title">{{ dateMode === 'today' ? '今日任务' : '明日任务' }}</span>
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
        <el-table-column prop="appointmentTime" label="时间" width="75" align="center" />
        <el-table-column prop="serviceName" label="服务" min-width="100" />
        <el-table-column label="单价" width="80" align="center">
          <template #default="{ row }">{{ row.unitPrice != null ? '¥' + row.unitPrice : '-' }}</template>
        </el-table-column>
        <el-table-column prop="elderlyName" label="老人" width="80" align="center" />
        <el-table-column prop="elderlyPhone" label="老人电话" width="120" align="center">
          <template #default="{ row }">{{ row.elderlyPhone || '-' }}</template>
        </el-table-column>
        <el-table-column prop="address" label="地址" min-width="150" show-overflow-tooltip />
        <el-table-column prop="staffName" label="服务人员" width="90" align="center">
          <template #default="{ row }">{{ row.staffName || '未派单' }}</template>
        </el-table-column>
        <el-table-column prop="staffPhone" label="人员电话" width="120" align="center">
          <template #default="{ row }">{{ row.staffPhone || '-' }}</template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" align="center" fixed="right">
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

    <!-- 收入趋势 + 订单状态 -->
    <el-row :gutter="20" class="chart-row">
      <el-col :xs="24" :lg="16">
        <el-card shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">经营趋势</span>
              <span class="card-sub">近 6 个月 · 订单量与收入</span>
            </div>
          </template>
          <ChartBox :option="trendOption" height="260px" />
        </el-card>
      </el-col>
      <el-col :xs="24" :lg="8">
        <el-card shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">订单状态</span>
              <span class="card-sub">共 {{ allOrders.length }} 单</span>
            </div>
          </template>
          <ChartBox v-if="statusData.length" :option="statusOption" height="260px" />
          <el-empty v-else description="暂无订单" :image-size="70" style="height: 260px" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 服务项分布 + 评分分布 -->
    <el-row :gutter="20" class="chart-row">
      <el-col :xs="24" :lg="12">
        <el-card shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">服务项订单分布</span>
              <span class="card-sub">TOP5</span>
            </div>
          </template>
          <ChartBox v-if="topServices.length" :option="serviceOption" height="230px" />
          <el-empty v-else description="暂无服务订单" :image-size="70" style="height: 230px" />
        </el-card>
      </el-col>
      <el-col :xs="24" :lg="12">
        <el-card shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">评分分布</span>
              <span class="card-sub">共 {{ ratedCount }} 条评价</span>
            </div>
          </template>
          <ChartBox v-if="ratedCount" :option="scoreOption" height="230px" />
          <el-empty v-else description="暂无评价" :image-size="70" style="height: 230px" />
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
  </div>
</template>

<script setup>
import { ref, computed, markRaw, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Calendar,
  Clock,
  Money,
  Star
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

const loadingTasks = ref(false)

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

function todayStr() {
  const n = new Date()
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`
}

function thisMonthStr() {
  return todayStr().slice(0, 7)
}

function tomorrowStr() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 近 n 个月的 YYYY-MM（含当月），升序 */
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
  const auth = getAuth()
  if (!auth) return null
  return auth.providerId || auth.id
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
    color: '#0d9488'
  },
  {
    key: 'pending',
    label: '待服务',
    value: todays.value.filter(o => o.status === 1 || o.status === 2 || o.status === 3).length,
    unit: '单',
    chip: `服务中 ${ongoingCount.value} 单`,
    foot: `待派单 ${unassignedCount.value} 单`,
    icon: markRaw(Clock),
    bg: '#fef3c7',
    color: '#d97706'
  },
  {
    key: 'income',
    label: '本月收入',
    value: money(monthIncome.value),
    chip: `本月 ${monthOrders.value.length} 单`,
    foot: `累计收入 ${money(totalIncome.value)}`,
    icon: markRaw(Money),
    bg: '#e0f2fe',
    color: '#0891b2'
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
    color: '#16a34a',
    valueColor: '#16a34a'
  }
])

/* ==================== 图表 ==================== */
const axisLabel = { color: '#a8a29e', fontSize: 11 }
const splitLine = { lineStyle: { color: '#f5f5f4' } }
const tooltipStyle = {
  backgroundColor: 'rgba(28,25,23,0.92)',
  borderWidth: 0,
  padding: [8, 12],
  textStyle: { color: '#fff', fontSize: 12 }
}

const monthStats = computed(() => {
  const months = lastMonths(6)
  return months.map(m => {
    const list = allOrders.value.filter(o => String(o.appointmentDate || '').startsWith(m))
    const income = list
      .filter(o => o.status === 4 || o.status === 5)
      .reduce((s, o) => s + Number(o.unitPrice || 0), 0)
    return { month: m, label: m.slice(2), count: list.length, income }
  })
})

const trendOption = computed(() => ({
  grid: { left: 6, right: 10, top: 46, bottom: 4, containLabel: true },
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    ...tooltipStyle
  },
  legend: {
    right: 0,
    top: 0,
    icon: 'roundRect',
    itemWidth: 9,
    itemHeight: 9,
    textStyle: { color: '#78716c', fontSize: 12 }
  },
  xAxis: {
    type: 'category',
    data: monthStats.value.map(m => m.label),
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
      barWidth: 18,
      itemStyle: {
        borderRadius: [6, 6, 0, 0],
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: '#2dd4bf' },
            { offset: 1, color: '#ccfbf1' }
          ]
        }
      },
      data: monthStats.value.map(m => m.count)
    },
    {
      name: '收入',
      type: 'line',
      yAxisIndex: 1,
      smooth: 0.2,
      symbol: 'circle',
      symbolSize: 7,
      lineStyle: { width: 2.5, color: '#f59e0b' },
      itemStyle: { color: '#f59e0b' },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(245,158,11,0.18)' },
            { offset: 1, color: 'rgba(245,158,11,0.01)' }
          ]
        }
      },
      data: monthStats.value.map(m => Number(m.income.toFixed(2)))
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

const statusOption = computed(() => ({
  title: {
    text: String(allOrders.value.length),
    subtext: '总订单',
    left: '36%',
    top: '38%',
    textAlign: 'center',
    textStyle: { color: '#1c1917', fontSize: 22, fontWeight: 700 },
    subtextStyle: { color: '#a8a29e', fontSize: 11 }
  },
  tooltip: { trigger: 'item', formatter: '{b}：{c} 单（{d}%）', ...tooltipStyle },
  legend: {
    orient: 'vertical',
    right: 4,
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
      center: ['36%', '50%'],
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

const scoreOption = computed(() => ({
  title: {
    text: avgScore.value,
    subtext: '综合评分',
    left: '32%',
    top: '40%',
    textAlign: 'center',
    textStyle: { color: '#16a34a', fontSize: 26, fontWeight: 700 },
    subtextStyle: { color: '#a8a29e', fontSize: 12 }
  },
  tooltip: { trigger: 'item', formatter: '{b}：{c} 条（{d}%）', ...tooltipStyle },
  legend: {
    orient: 'vertical',
    right: 4,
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
      center: ['32%', '50%'],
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
}))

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
    // 订单与评价并行拉取，互不阻塞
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

onMounted(() => {
  loadTodayTasks()
})
</script>

<style scoped>
.stat-row .el-col,
.chart-row .el-col {
  margin-bottom: 20px;
}

/* ===== KPI ===== */
.stat-card {
  border-radius: 14px;
  border: 1px solid var(--care-border);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.stat-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 24px rgba(28, 25, 23, 0.08);
}

.stat-card :deep(.el-card__body) {
  padding: 18px 20px 16px;
}

.stat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.stat-icon {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-chip {
  font-size: 12px;
  font-weight: 600;
  padding: 3px 9px;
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
  color: var(--care-text-secondary);
  margin-top: 4px;
}

.stat-foot {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--care-border);
  font-size: 12px;
  color: #a8a29e;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ===== 图表卡片 ===== */
.chart-card,
.task-card {
  border-radius: 14px;
  border: 1px solid var(--care-border);
  /* 已提到首页第二行，需要与下方图表保持行距 */
  margin-bottom: 20px;
}

.chart-card :deep(.el-card__header),
.task-card :deep(.el-card__header) {
  padding: 14px 18px;
  border-bottom: 1px solid var(--care-border);
}

.chart-card :deep(.el-card__body) {
  padding: 8px 12px 12px;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--care-text);
}

.card-sub {
  font-size: 12px;
  color: #a8a29e;
}

.head-right {
  display: flex;
  align-items: center;
  gap: 12px;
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
</style>
