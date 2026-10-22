<template>
  <div class="provider-dashboard-page">
    <!-- 统计卡片 -->
    <el-row :gutter="24" class="stat-row">
      <el-col :xs="24" :sm="12" :lg="6" v-for="item in statCards" :key="item.label">
        <el-card shadow="hover" class="stat-card">
          <p class="stat-label">{{ item.label }}</p>
          <p class="stat-value" :style="{ color: item.color }">{{ item.value }}</p>
        </el-card>
      </el-col>
    </el-row>

    <!-- 今日任务 -->
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <el-radio-group v-model="dateMode" size="small">
            <el-radio-button value="today">今日</el-radio-button>
            <el-radio-button value="tomorrow">明日</el-radio-button>
          </el-radio-group>
        </div>
      </template>
      <el-table v-loading="loadingTasks" :data="displayTasks" stripe style="width: 100%">
        <el-table-column prop="appointmentDate" label="日期" width="105" align="center" />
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
            <el-button
              v-if="row.status === 2"
              link
              type="primary"
              @click="handleStart(row)"
            >
              开始服务
            </el-button>
            <el-button
              v-if="row.status === 3"
              link
              type="success"
              @click="handleComplete(row)"
            >
              完成
            </el-button>
            <span v-if="row.status === 4 || row.status === 5 || row.status === 6" class="op-none">无</span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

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
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAuth } from '../auth'
import {
  getOrdersByProvider,
  getEvaluations,
  getStaffByProvider,
  dispatchOrder,
  startOrder,
  completeOrder,
  getServiceItems
} from '../api'

const loadingTasks = ref(false)
const statCards = ref([
  { label: '今日订单', value: '-', color: '#1c1917' },
  { label: '待服务', value: '-', color: '#1c1917' },
  { label: '本月收入', value: '-', color: '#1c1917' },
  { label: '综合评分', value: '-', color: '#16a34a' }
])

// 任务列表日期切换：今日 / 明日
const dateMode = ref('today')
// 所有订单按日期缓存，切换 Tab 无需重新请求
const allOrders = ref([])
const displayTasks = computed(() => {
  const target = dateMode.value === 'tomorrow' ? tomorrowStr() : todayStr()
  return allOrders.value.filter(o => String(o.appointmentDate) === target)
})

// 派单弹窗状态
const dispatchDialogVisible = ref(false)
const staffLoading = ref(false)
const dispatching = ref(false)
const staffOptions = ref([])
const selectedStaffId = ref(null)
const currentOrder = ref(null)

// 服务项目字典：id -> 名称（派单下拉里翻译员工岗位）
const serviceItemMap = ref({})

function staffJobText(staff) {
  if (!staff.jobTitle) return '未填岗位'
  const names = String(staff.jobTitle)
    .split(',')
    .map(id => serviceItemMap.value[id.trim()])
    .filter(Boolean)
  return names.length > 0 ? names.join('、') : staff.jobTitle
}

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
  const n = new Date()
  const p = (x) => String(x).padStart(2, '0')
  return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`
}

function thisMonthStr() {
  return todayStr().slice(0, 7) // YYYY-MM
}

function tomorrowStr() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function getProviderId() {
  const auth = getAuth()
  if (!auth) return null
  return auth.providerId || auth.id
}

// === 派单 ===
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

// === 开始服务（已派单 2 → 服务中 3） ===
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

// === 完成工单 ===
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

async function loadTodayTasks() {
  const providerId = getProviderId()
  if (!providerId) return
  loadingTasks.value = true
  try {
    // 订单与评价并行拉取，互不阻塞
    const [orderRes, evaluationRes] = await Promise.allSettled([
      getOrdersByProvider(providerId),
      getEvaluations()
    ])

    if (orderRes.status === 'fulfilled' && orderRes.value.data.code === 200) {
      const all = orderRes.value.data.data || []
      const today = todayStr()
      const month = thisMonthStr()

      // 今日任务与订单/待服务数
      const todays = all.filter(o => String(o.appointmentDate) === today)
      allOrders.value = all // 供今日/明日切换
      statCards.value[0].value = String(todays.length)
      // 待服务：今天已派/服务中但还没完成的
      statCards.value[1].value = String(todays.filter(o => o.status === 1 || o.status === 2 || o.status === 3).length)

      // 本月收入：本月服务已完成的订单（待评价 4 / 已完成 5）单价合计
      const monthDone = all.filter(o => String(o.appointmentDate).startsWith(month) && (o.status === 4 || o.status === 5))
      const income = monthDone.reduce((s, o) => s + Number(o.unitPrice || 0), 0)
      statCards.value[2].value = '¥' + income.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    } else {
      ElMessage.error('加载今日任务失败')
    }

    // 综合评分：本服务商收到的评价平均分
    if (evaluationRes.status === 'fulfilled' && evaluationRes.value.data.code === 200) {
      const mine = (evaluationRes.value.data.data || []).filter(e => e.toProviderId === Number(providerId))
      const rated = mine.filter(e => e.rating > 0)
      statCards.value[3].value = rated.length
        ? (rated.reduce((s, e) => s + e.rating, 0) / rated.length).toFixed(1)
        : '--'
    } else {
      statCards.value[3].value = '--'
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
.stat-row {
  margin-bottom: 24px;
}

.stat-card {
  border-radius: 12px;
}

.stat-label {
  font-size: 14px;
  color: var(--care-text-secondary);
  margin: 0 0 12px;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  margin: 0;
}

.card-header {
  font-weight: 600;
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
