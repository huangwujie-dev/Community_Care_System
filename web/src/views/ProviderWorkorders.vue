<template>
  <div class="provider-workorders-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>我的工单</span>
          <el-button type="primary" size="small" @click="loadWorkorders">刷新</el-button>
        </div>
      </template>

      <el-alert
        class="flow-tip"
        type="info"
        :closable="false"
        show-icon
        title="平台派单给您之后，工单才会出现在这里；尚未派单的订单在平台运营侧处理，此处不显示"
      />

      <el-table
        v-loading="loading"
        :data="workorders"
        stripe
        class="center-table"
        :row-class-name="rowClassName"
        empty-text="平台还未派单给您，暂无可处理的工单"
        style="width: 100%"
      >
        <el-table-column prop="id" label="工单ID" width="62" align="center" />
        <el-table-column prop="orderNo" label="工单号" min-width="100" align="center">
          <template #default="{ row }">
            <el-tooltip :content="row.orderNo" placement="top" :show-after="200">
              <span class="cell-ellipsis">{{ row.orderNo }}</span>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="服务类型" min-width="76" align="center">
          <template #default="{ row }">
            <span v-if="row.serviceName">{{ row.serviceName }}</span>
            <span v-else-if="row.itemId" class="text-muted">服务#{{ row.itemId }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="服务简介" min-width="86" align="center">
          <template #default="{ row }">
            <el-tooltip
              v-if="row.serviceDescription"
              :content="row.serviceDescription"
              placement="top"
              :show-after="200"
            >
              <span class="cell-ellipsis">{{ row.serviceDescription }}</span>
            </el-tooltip>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="单价" width="68" align="center">
          <template #default="{ row }">
            <span v-if="row.unitPrice != null">¥{{ row.unitPrice }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="老人姓名" width="72" align="center">
          <template #default="{ row }">
            <span v-if="row.elderlyName">{{ row.elderlyName }}</span>
            <span v-else-if="row.elderlyUserId" class="text-muted">用户#{{ row.elderlyUserId }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="appointmentDate" label="预约日期" min-width="96" align="center" />
        <el-table-column prop="appointmentTime" label="预约时间" width="64" align="center" />
        <el-table-column label="所属社区" min-width="72" align="center">
          <template #default="{ row }">
            <span v-if="row.communityName">{{ row.communityName }}</span>
            <span v-else-if="row.communityId" class="text-muted">社区#{{ row.communityId }}</span>
            <span v-else class="text-muted">未分配</span>
          </template>
        </el-table-column>
        <el-table-column label="服务人员" min-width="60" align="center">
          <template #default="{ row }">
            <span v-if="row.staffName">{{ row.staffName }}</span>
            <span v-else-if="row.staffId" class="text-muted">员工#{{ row.staffId }}</span>
            <span v-else class="text-muted">未指派</span>
          </template>
        </el-table-column>
        <el-table-column label="下单时间" width="92" align="center">
          <template #default="{ row }">
            <div v-if="row.createTime" class="time-cell">
              <span>{{ formatTime(row.createTime).slice(0, 10) }}</span>
              <span>{{ formatTime(row.createTime).slice(11) }}</span>
            </div>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="派单时间" width="92" align="center">
          <template #default="{ row }">
            <div v-if="row.assignedAt" class="time-cell">
              <span>{{ formatTime(row.assignedAt).slice(0, 10) }}</span>
              <span>{{ formatTime(row.assignedAt).slice(11) }}</span>
            </div>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="64" align="center">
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
            <span v-if="row.status === 4 || row.status === 5 || row.status === 6" class="text-muted">无</span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 派单弹窗 -->
    <el-dialog
      v-model="dispatchDialogVisible"
      title="选择服务人员派单"
      width="500px"
    >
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
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAuth } from '../auth'
import {
  getOrdersByProvider,
  getStaffByProvider,
  dispatchOrder,
  startOrder,
  completeOrder,
  getServiceItems
} from '../api.js'

const route = useRoute()
const loading = ref(false)
const workorders = ref([])

// 从首页「详情」跳转过来时，高亮目标工单行
const highlightId = ref(null)
const rowClassName = ({ row }) => (highlightId.value && row.id === highlightId.value ? 'highlight-row' : '')

// 服务项目字典：id -> 名称（用于把员工岗位的 ID 串翻译成服务名称）
const serviceItemMap = ref({})

function staffJobText(staff) {
  if (!staff.jobTitle) return '未填岗位'
  const names = String(staff.jobTitle)
    .split(',')
    .map(id => serviceItemMap.value[id.trim()])
    .filter(Boolean)
  return names.length > 0 ? names.join('、') : staff.jobTitle
}

async function loadServiceItemMap() {
  try {
    const res = await getServiceItems()
    if (res.data.code === 200) {
      const map = {}
      for (const item of res.data.data || []) {
        map[item.id] = item.name
      }
      serviceItemMap.value = map
    }
  } catch (e) { /* 字典加载失败时回退显示原始 ID 串 */ }
}

// 派单相关
const dispatchDialogVisible = ref(false)
const staffLoading = ref(false)
const staffOptions = ref([])
const currentOrder = ref(null)
const selectedStaffId = ref(null)
const dispatching = ref(false)

// 从 auth 获取 providerId（优先 providerId，回退到 id）
function getProviderId() {
  const auth = getAuth()
  if (!auth) return null
  return auth.providerId || auth.id
}

const statusMap = {
  0: { text: '待分配', type: 'info' },
  1: { text: '待接单', type: 'warning' },
  2: { text: '已接单', type: 'primary' },
  3: { text: '服务中', type: 'primary' },
  4: { text: '待评价', type: 'warning' },
  5: { text: '已完成', type: 'success' },
  6: { text: '已取消', type: 'info' }
}

const statusText = (status) => statusMap[status]?.text || '未知'
const statusType = (status) => statusMap[status]?.type || 'info'

/** 后端返回 ISO 字符串（如 2026-09-20T20:10:41），转为 2026-09-20 20:10 */
function formatTime(v) {
  if (!v) return '-'
  const s = String(v).replace('T', ' ')
  return s.length > 16 ? s.slice(0, 16) : s
}

async function loadWorkorders() {
  const providerId = getProviderId()
  if (!providerId) {
    ElMessage.error('未获取到服务商信息，请重新登录')
    return
  }
  loading.value = true
  try {
    const res = await getOrdersByProvider(providerId)
    if (res.data.code === 200) {
      workorders.value = res.data.data || []
    } else {
      ElMessage.error(res.data.message || '加载工单失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '加载工单失败')
  } finally {
    loading.value = false
  }
}

async function loadStaffOptions() {
  const providerId = getProviderId()
  if (!providerId) return
  staffLoading.value = true
  try {
    const res = await getStaffByProvider(providerId)
    if (res.data.code === 200) {
      staffOptions.value = res.data.data || []
      if (staffOptions.value.length === 0) {
        ElMessage.warning('暂无可派单的服务人员')
      }
    } else {
      ElMessage.error(res.data.message || '加载服务人员失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '加载服务人员失败')
  } finally {
    staffLoading.value = false
  }
}

async function openDispatchDialog(row) {
  currentOrder.value = row
  selectedStaffId.value = null
  dispatchDialogVisible.value = true
  await loadStaffOptions()
}

async function handleDispatch() {
  if (!currentOrder.value || !selectedStaffId.value) return
  const providerId = getProviderId()
  dispatching.value = true
  try {
    const res = await dispatchOrder(
      currentOrder.value.id,
      selectedStaffId.value,
      providerId
    )
    if (res.data.code === 200) {
      ElMessage.success('派单成功')
      dispatchDialogVisible.value = false
      await loadWorkorders()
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
  const operatorId = getProviderId()
  loading.value = true
  try {
    const res = await startOrder(row.id, operatorId)
    if (res.data.code === 200) {
      ElMessage.success('已开始服务')
      await loadWorkorders()
    } else {
      ElMessage.error(res.data.message || '操作失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '操作失败')
  } finally {
    loading.value = false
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
  const operatorId = getProviderId()
  loading.value = true
  try {
    const res = await completeOrder(row.id, operatorId)
    if (res.data.code === 200) {
      ElMessage.success('服务已完成，等待用户评价')
      await loadWorkorders()
    } else {
      ElMessage.error(res.data.message || '完成工单失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '完成工单失败')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadWorkorders()
  loadServiceItemMap()
  const qid = Number(route.query.orderId)
  if (qid > 0) highlightId.value = qid
})
</script>

<style scoped>
.flow-tip {
  margin-bottom: 16px;
}

/* 首页「详情」跳转过来的高亮行 */
:deep(.el-table .highlight-row) {
  background-color: #ecfdf5 !important;
}
:deep(.el-table .highlight-row:hover > td) {
  background-color: #d1fae5 !important;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
}

.dispatch-tip {
  margin: 0 0 16px;
  color: var(--care-text-secondary);
}

.text-muted {
  color: var(--care-text-secondary);
}

.cell-ellipsis {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 全表：表头与单元格文字居中 */
.center-table :deep(.el-table th.el-table__cell),
.center-table :deep(.el-table td.el-table__cell) {
  text-align: center;
}

/* 收紧单元格左右内边距，避免出现横向滚动条 */
.center-table :deep(.el-table .cell) {
  padding: 0 6px;
}

/* 时间列两行显示：上行日期、下行时间，省一半列宽 */
.time-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.4;
  white-space: nowrap;
}
.time-cell span:last-child {
  color: var(--care-text-secondary);
  font-size: 12px;
}
</style>
