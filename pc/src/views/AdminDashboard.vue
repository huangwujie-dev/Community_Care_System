<template>
  <div class="dashboard-page">
    <!-- 顶部统计卡片 -->
    <el-row :gutter="24" class="stat-row">
      <el-col :xs="24" :sm="12" :lg="6" v-for="item in statCards" :key="item.label">
        <el-card shadow="hover" class="stat-card stat-card--clickable" @click="router.push(item.to)">
          <div class="stat-header">
            <div class="stat-icon" :style="{ backgroundColor: item.iconBg, color: item.iconColor }">
              <el-icon size="20"><component :is="item.icon" /></el-icon>
            </div>
            <span v-if="item.trend" class="stat-trend" :style="{ color: item.trendColor }">{{ item.trend }}</span>
          </div>
          <div class="stat-value">{{ item.value }}</div>
          <div class="stat-label">{{ item.label }}</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 最近工单与待办事项 -->
    <el-row :gutter="24" class="content-row">
      <el-col :xs="24" :lg="16">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>最近工单</span>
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
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>待办事项</span>
            </div>
          </template>
          <ul class="todo-list">
            <li v-for="todo in todoList" :key="todo.id" class="todo-item todo-item--clickable" @click="router.push(todo.to)">
              <span class="todo-dot" :style="{ backgroundColor: todo.color }"></span>
              <div class="todo-body">
                <p class="todo-title">{{ todo.title }}</p>
                <p class="todo-time">{{ todo.time }}</p>
              </div>
            </li>
            <li v-if="!todoList.length && !loadingTodos" class="todo-empty">暂无待办事项 🎉</li>
          </ul>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, markRaw, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { UserFilled, DocumentCopy, User, Star } from '@element-plus/icons-vue'
import {
  getOrderList,
  getUserList,
  getProviderByStatus,
  getEvaluations,
  getServiceAuditList,
  getAnnouncements
} from '../api'

const router = useRouter()

// 统计卡片：value 由 loadStats() 从各服务真实数据填充
const statCards = ref([
  { key: 'elderly', label: '注册老人', value: '--', icon: markRaw(UserFilled), iconBg: '#ccfbf1', iconColor: '#0d9488', to: '/admin/users' },
  { key: 'todayOrders', label: '今日工单', value: '--', icon: markRaw(DocumentCopy), iconBg: '#e0f2fe', iconColor: '#0891b2', to: '/admin/workorders' },
  { key: 'pendingProviders', label: '待审核服务商', value: '--', icon: markRaw(User), iconBg: '#fef3c7', iconColor: '#d97706', to: '/admin/provider-audit' },
  { key: 'avgScore', label: '平均评分', value: '--', icon: markRaw(Star), iconBg: '#dcfce7', iconColor: '#16a34a', to: '/admin/evaluations' }
])

const loadingOrders = ref(false)
const recentWorkorders = ref([])

const statusMap = {
  0: { text: '待分配', type: 'warning' },
  1: { text: '待接单', type: 'warning' },
  2: { text: '已派单', type: 'primary' },
  3: { text: '服务中', type: 'primary' },
  4: { text: '待评价', type: 'warning' },
  5: { text: '已完成', type: 'success' },
  6: { text: '已取消', type: 'info' }
}
const statusText = (status) => statusMap[status]?.text || '未知'
const statusType = (status) => statusMap[status]?.type || 'info'

function todayStr() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function setStat(key, value) {
  const card = statCards.value.find(c => c.key === key)
  if (card) card.value = value
}

// 聚合各服务真实数据：卡片数值 + 待办事项
async function loadStats() {
  const [userRes, orderRes, providerRes, evaluationRes, serviceAuditRes, announcementRes] = await Promise.allSettled([
    getUserList(),
    getOrderList(),
    getProviderByStatus(0),
    getEvaluations(),
    getServiceAuditList(2),
    getAnnouncements()
  ])

  const users = userRes.status === 'fulfilled' && userRes.value.data.code === 200 ? (userRes.value.data.data || []) : []
  const orders = orderRes.status === 'fulfilled' && orderRes.value.data.code === 200 ? (orderRes.value.data.data || []) : []
  const pendingProviders = providerRes.status === 'fulfilled' && providerRes.value.data.code === 200 ? (providerRes.value.data.data || []) : []
  const evaluations = evaluationRes.status === 'fulfilled' && evaluationRes.value.data.code === 200 ? (evaluationRes.value.data.data || []) : []
  const pendingServices = serviceAuditRes.status === 'fulfilled' && serviceAuditRes.value.data.code === 200 ? (serviceAuditRes.value.data.data || []) : []
  const announcements = announcementRes.status === 'fulfilled' && announcementRes.value.data.code === 200 ? (announcementRes.value.data.data || []) : []

  // 卡片数值
  setStat('elderly', String(users.filter(u => u.role === 1).length))
  const today = todayStr()
  setStat('todayOrders', String(orders.filter(o => (o.appointmentDate || '').startsWith(today)).length))
  setStat('pendingProviders', String(pendingProviders.length))
  const rated = evaluations.filter(e => e.rating > 0)
  setStat('avgScore', rated.length ? (rated.reduce((s, e) => s + e.rating, 0) / rated.length).toFixed(1) : '--')

  // 待办事项（真实数据统计，点击跳转对应模块）
  const todos = []
  const pendingOrders = orders.filter(o => o.status === 0).length
  if (pendingOrders > 0) {
    todos.push({ id: 'orders', title: `${pendingOrders} 条工单待分配服务商`, time: '来自工单管理', color: '#dc2626', to: '/admin/workorders' })
  }
  if (pendingProviders.length > 0) {
    todos.push({ id: 'providers', title: `${pendingProviders.length} 家服务商资质待审核`, time: '来自服务商审核', color: '#d97706', to: '/admin/provider-audit' })
  }
  if (pendingServices.length > 0) {
    todos.push({ id: 'services', title: `${pendingServices.length} 个服务待上架审核`, time: '来自服务上架审核', color: '#0891b2', to: '/admin/service-audit' })
  }
  const pendingAnnouncements = announcements.filter(a => a.status === 0)
  if (pendingAnnouncements.length > 0) {
    const latest = pendingAnnouncements.reduce((a, b) => ((b.publishTime || b.createTime || '') > (a.publishTime || a.createTime || '') ? b : a))
    todos.push({ id: 'announcements', title: `${pendingAnnouncements.length} 条公告待审核`, time: `来自公告管理 · ${latest.title || ''}`, color: '#a855f7', to: '/admin/announcements' })
  }
  const badReviews = evaluations.filter(e => e.rating > 0 && e.rating <= 2).length
  if (badReviews > 0) {
    todos.push({ id: 'reviews', title: `${badReviews} 条差评需跟进`, time: '来自评价管理', color: '#0d9488', to: '/admin/evaluations' })
  }
  todoList.value = todos
  loadingTodos.value = false

  const failed = [userRes, orderRes, providerRes, evaluationRes, serviceAuditRes, announcementRes].filter(r => r.status === 'rejected')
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

const todoList = ref([])
const loadingTodos = ref(true)

onMounted(() => {
  loadRecentWorkorders()
  loadStats()
})
</script>

<style scoped>
.stat-row {
  margin-bottom: 24px;
}

.stat-card {
  border-radius: 12px;
}

.stat-card--clickable {
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.stat-card--clickable:hover {
  transform: translateY(-2px);
}

.stat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.stat-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-trend {
  font-size: 12px;
  font-weight: 600;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  line-height: 1;
  margin-bottom: 8px;
}

.stat-label {
  font-size: 14px;
  color: var(--care-text-secondary);
}

.content-row .el-col {
  margin-bottom: 24px;
}

.card-header {
  font-weight: 600;
}

.todo-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.todo-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--care-border);
}

.todo-item--clickable {
  cursor: pointer;
}

.todo-item--clickable:hover .todo-title {
  color: var(--el-color-primary, #409eff);
}

.todo-empty {
  padding: 24px 0;
  text-align: center;
  font-size: 13px;
  color: var(--care-text-secondary);
}

.todo-item:last-child {
  border-bottom: none;
}

.todo-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 6px;
  flex-shrink: 0;
}

.todo-title {
  font-size: 14px;
  font-weight: 500;
  margin: 0 0 4px;
}

.todo-time {
  font-size: 12px;
  color: var(--care-text-secondary);
  margin: 0;
}
</style>
