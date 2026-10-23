<template>
  <div class="dashboard-page">
    <!-- 顶部 KPI -->
    <el-row :gutter="20" class="stat-row">
      <el-col :xs="24" :sm="12" :lg="6" v-for="item in statCards" :key="item.key">
        <el-card shadow="hover" class="stat-card" @click="router.push(item.to)">
          <div class="stat-top">
            <div class="stat-icon" :style="{ background: item.bg, color: item.color }">
              <el-icon :size="20"><component :is="item.icon" /></el-icon>
            </div>
            <span class="stat-chip" :style="{ background: item.bg, color: item.color }">{{ item.chip }}</span>
          </div>
          <div class="stat-value">
            {{ item.value }}<span v-if="item.unit" class="stat-unit">{{ item.unit }}</span>
          </div>
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-foot">{{ item.foot }}</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 最近工单 + 待办 -->
    <el-row :gutter="20" class="content-row">
      <el-col :xs="24" :lg="16">
        <el-card shadow="hover" class="table-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">最近工单</span>
              <el-button link type="primary" size="small" @click="router.push('/admin/workorders')">查看全部</el-button>
            </div>
          </template>
          <el-table v-loading="loadingOrders" :data="recentWorkorders" stripe style="width: 100%">
            <el-table-column prop="orderNo" label="工单号" min-width="180" show-overflow-tooltip />
            <el-table-column prop="serviceName" label="服务" min-width="110" />
            <el-table-column prop="elderlyName" label="老人" width="90" />
            <el-table-column prop="status" label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="statusType(row.status)" effect="light" round>
                  {{ statusText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="时间" width="160">
              <template #default="{ row }">{{ row.appointmentDate }} {{ row.appointmentTime }}</template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="8">
        <el-card shadow="hover" class="todo-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">待办事项</span>
              <span class="todo-count" :class="{ zero: !todoList.length }">{{ todoList.length }}</span>
            </div>
          </template>
          <ul class="todo-list">
            <li v-for="todo in todoList" :key="todo.id" class="todo-item" @click="router.push(todo.to)">
              <span class="todo-dot" :style="{ backgroundColor: todo.color }"></span>
              <div class="todo-body">
                <p class="todo-title">{{ todo.title }}</p>
                <p class="todo-time">{{ todo.time }}</p>
              </div>
              <el-icon class="todo-arrow" :size="14"><ArrowRight /></el-icon>
            </li>
            <li v-if="!todoList.length && !loadingTodos" class="todo-empty">暂无待办事项 🎉</li>
          </ul>
        </el-card>
      </el-col>
    </el-row>

    <!-- 趋势 + 状态分布 -->
    <el-row :gutter="20" class="chart-row">
      <el-col :xs="24" :lg="16">
        <el-card shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">工单趋势</span>
              <el-radio-group v-model="trendRange" size="small">
                <el-radio-button value="7d">近 7 天</el-radio-button>
                <el-radio-button value="6m">近 6 个月</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <ChartBox :option="trendOption" height="248px" />
        </el-card>
      </el-col>
      <el-col :xs="24" :lg="8">
        <el-card shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">工单状态</span>
              <span class="card-sub">共 {{ orders.length }} 单</span>
            </div>
          </template>
          <ChartBox v-if="statusData.length" :option="statusOption" height="248px" />
          <el-empty v-else description="暂无工单数据" :image-size="70" style="height: 248px" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 服务类别 + 评分分布 -->
    <el-row :gutter="20" class="chart-row">
      <el-col :xs="24" :lg="12">
        <el-card shadow="hover" class="chart-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">热门服务 TOP5</span>
              <span class="card-sub">按订单量排序</span>
            </div>
          </template>
          <ChartBox v-if="topServices.length" :option="serviceOption" height="228px" />
          <el-empty v-else description="暂无服务订单" :image-size="70" style="height: 228px" />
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
          <ChartBox v-if="ratedCount" :option="scoreOption" height="228px" />
          <el-empty v-else description="暂无评价数据" :image-size="70" style="height: 228px" />
        </el-card>
      </el-col>
    </el-row>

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
  ArrowRight
} from '@element-plus/icons-vue'
import ChartBox from '../components/ChartBox.vue'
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

/* ==================== 数据源 ==================== */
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

/** 近 n 天日期（含今天），升序 */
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

/** 近 n 个月（含当月），YYYY-MM 升序 */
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
      label: '注册老人',
      value: elderlyCount.value,
      unit: '人',
      chip: `${familyCount.value} 位家属`,
      foot: `服务商 ${providers.value.length} 家 · 用户共 ${users.value.length} 个`,
      icon: markRaw(UserFilled),
      bg: '#ccfbf1',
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
      color: '#0891b2',
      to: '/admin/workorders'
    },
    {
      key: 'providers',
      label: '待审核服务商',
      value: pendingProviders.value.length,
      unit: '家',
      chip: `服务待审 ${pendingServices.value.length}`,
      foot: `公告待审 ${announcements.value.filter(a => a.status === 0).length} 条`,
      icon: markRaw(User),
      bg: '#fef3c7',
      color: '#d97706',
      to: '/admin/provider-audit'
    },
    {
      key: 'score',
      label: '平均评分',
      value: avgScore.value,
      unit: '分',
      chip: `${ratedCount.value} 条评价`,
      foot: `差评跟进 ${evaluations.value.filter(e => e.rating > 0 && e.rating <= 2).length} 条`,
      icon: markRaw(Star),
      bg: '#dcfce7',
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
  padding: [8, 12],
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
  grid: { left: 6, right: 12, top: 42, bottom: 4, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, ...tooltipStyle },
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
      splitLine: { lineStyle: { color: chartSplitColor } },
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
      barWidth: trendRange.value === '6m' ? 22 : 16,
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
      data: trendData.value.map(t => t.total)
    },
    {
      name: '服务金额',
      type: 'line',
      yAxisIndex: 1,
      smooth: 0.2,
      symbol: 'circle',
      symbolSize: 6,
      itemStyle: { color: '#f59e0b' },
      lineStyle: { width: 2.5, color: '#f59e0b' },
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
      itemStyle: { borderColor: '#fff', borderWidth: 2 },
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
      splitLine: { lineStyle: { color: chartSplitColor } },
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

const scoreOption = computed(() => ({
  title: {
    text: avgScore.value,
    subtext: '平均评分',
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

  // 待办事项（真实数据，点击跳对应模块）
  const todos = []
  const pendingOrders = orders.value.filter(o => o.status === 0).length
  if (pendingOrders > 0) {
    todos.push({ id: 'orders', title: `${pendingOrders} 条工单待分配服务商`, time: '来自工单管理', color: '#dc2626', to: '/admin/workorders' })
  }
  if (pendingProviders.value.length > 0) {
    todos.push({ id: 'providers', title: `${pendingProviders.value.length} 家服务商资质待审核`, time: '来自服务商审核', color: '#d97706', to: '/admin/provider-audit' })
  }
  if (pendingServices.value.length > 0) {
    todos.push({ id: 'services', title: `${pendingServices.value.length} 个服务待上架审核`, time: '来自服务上架审核', color: '#0891b2', to: '/admin/service-audit' })
  }
  const pendingAnnouncements = announcements.value.filter(a => a.status === 0)
  if (pendingAnnouncements.length > 0) {
    const latest = pendingAnnouncements.reduce((a, b) =>
      (b.publishTime || b.createTime || '') > (a.publishTime || a.createTime || '') ? b : a
    )
    todos.push({ id: 'announcements', title: `${pendingAnnouncements.length} 条公告待审核`, time: `来自公告管理 · ${latest.title || ''}`, color: '#a855f7', to: '/admin/announcements' })
  }
  const badReviews = evaluations.value.filter(e => e.rating > 0 && e.rating <= 2).length
  if (badReviews > 0) {
    todos.push({ id: 'reviews', title: `${badReviews} 条差评需跟进`, time: '来自评价管理', color: '#0d9488', to: '/admin/evaluations' })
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
      // 接口按 ID 升序返回，取最近的 6 条
      recentWorkorders.value = (res.data.data || []).slice(-6).reverse()
    }
  } catch (e) {
    ElMessage.error('加载最近工单失败')
  } finally {
    loadingOrders.value = false
  }
}

onMounted(() => {
  loadRecentWorkorders()
  loadStats()
})
</script>

<style scoped>
.dashboard-page {
  padding-bottom: 8px;
}

.stat-row .el-col,
.chart-row .el-col,
.content-row .el-col {
  margin-bottom: 20px;
}

/* ===== KPI 卡片 ===== */
.stat-card {
  border-radius: 14px;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
  border: 1px solid var(--care-border);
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
.table-card,
.todo-card {
  border-radius: 14px;
  border: 1px solid var(--care-border);
  height: 100%;
}

.chart-card :deep(.el-card__header),
.table-card :deep(.el-card__header),
.todo-card :deep(.el-card__header) {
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
}

/* 待办卡与最近工单等高，空态垂直居中，避免一大片空白 */
.todo-card :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
}

.todo-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 4px;
  border-bottom: 1px solid #f5f5f4;
  cursor: pointer;
  transition: background 0.15s;
  border-radius: 8px;
}

.todo-item:hover {
  background: #fafaf9;
}

.todo-item:hover .todo-title {
  color: var(--care-primary);
}

.todo-item:hover .todo-arrow {
  opacity: 1;
  transform: translateX(2px);
}

.todo-item:last-child {
  border-bottom: none;
}

.todo-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 7px;
  flex-shrink: 0;
}

.todo-body {
  flex: 1;
  min-width: 0;
}

.todo-title {
  font-size: 14px;
  font-weight: 500;
  margin: 0 0 4px;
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
  opacity: 0;
  margin-top: 4px;
  transition: opacity 0.15s, transform 0.15s;
}

.todo-empty {
  margin: auto;
  padding: 12px 0;
  text-align: center;
  font-size: 13px;
  color: var(--care-text-secondary);
}
</style>
