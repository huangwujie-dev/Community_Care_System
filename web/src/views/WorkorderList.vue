<template>
  <div class="workorder-list-page">
    <el-alert
      class="flow-tip"
      type="info"
      :closable="false"
      show-icon
      title="小程序「预约已上架服务」的工单会直接派给该服务商，不必在这里派单；只有「发布服务需求」提交的、未指定服务商的工单会进入这里等待平台派单，派单成功后才会出现在对应服务商的「我的工单」中"
    />

    <div class="status-tabs">
      <el-radio-group v-model="activeStatus" @change="handleStatusChange">
        <el-radio-button value="all">全部</el-radio-button>
        <el-radio-button value="pending">待分配</el-radio-button>
        <el-radio-button value="processing">进行中</el-radio-button>
        <el-radio-button value="rating">待评价</el-radio-button>
        <el-radio-button value="completed">已完成</el-radio-button>
        <el-radio-button value="cancelled">已取消</el-radio-button>
      </el-radio-group>
    </div>

    <el-card shadow="hover">
      <template #header>
        <div class="card-header"><span>工单列表</span></div>
      </template>
      <el-table v-loading="loading" :data="filteredWorkorders" stripe style="width: 100%" class="workorder-table">
        <el-table-column prop="orderNo" label="工单号" min-width="145" show-overflow-tooltip />
        <el-table-column prop="serviceName" label="服务类型" min-width="96" show-overflow-tooltip />
        <el-table-column label="服务简介" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">{{ row.serviceDescription || '-' }}</template>
        </el-table-column>
        <el-table-column label="老人" width="78">
          <template #default="{ row }">{{ row.elder }}</template>
        </el-table-column>
        <el-table-column label="服务商" min-width="125">
          <template #default="{ row }">
            <template v-if="row.assigned">
              <el-tooltip v-if="row.providerName" :content="row.providerName" placement="top" :show-after="200">
                <span class="cell-ellipsis">{{ row.providerName }}</span>
              </el-tooltip>
              <span v-else class="text-muted">-</span>
            </template>
            <template v-else>
              <el-tag type="info" effect="plain" size="small" round>未派单</el-tag>
              <div v-if="row.providerName" class="text-muted cell-ellipsis">意向：{{ row.providerName }}</div>
            </template>
          </template>
        </el-table-column>
        <el-table-column label="下单时间" width="110" align="center">
          <template #default="{ row }">
            <div v-if="row.createTime" class="time-cell">
              <span>{{ formatTime(row.createTime).slice(0, 10) }}</span>
              <span>{{ formatTime(row.createTime).slice(11) }}</span>
            </div>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="派单时间" width="110" align="center">
          <template #default="{ row }">
            <div v-if="row.assignedAt" class="time-cell">
              <span>{{ formatTime(row.assignedAt).slice(0, 10) }}</span>
              <span>{{ formatTime(row.assignedAt).slice(11) }}</span>
            </div>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="84">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="92" align="center">
          <template #default="{ row }">
            <el-button v-if="row.status === 0" link type="primary" @click="openAssign(row)">分配服务商</el-button>
            <el-button v-else-if="row.status === 5 || row.status === 6" link type="danger" @click="handleDelete(row)">删除</el-button>
            <span v-else>-</span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="assignVisible" title="分配服务商" width="420px">
      <el-select v-model="assignForm.providerId" placeholder="请选择服务商" style="width: 100%">
        <el-option v-for="p in providerOptions" :key="p.id" :label="p.orgName" :value="p.id" />
      </el-select>
      <template #footer>
        <el-button @click="assignVisible = false">取消</el-button>
        <el-button type="primary" :loading="assigning" @click="handleAssign">确认分配</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getOrderList, getProviderList, assignProvider, deleteOrder } from '../api'

const loading = ref(false)
const activeStatus = ref('all')
const workorders = ref([])
const providerOptions = ref([])
const assignVisible = ref(false)
const assigning = ref(false)
const assignForm = ref({ orderId: null, providerId: null })

const statusText = (s) => {
  const map = { 0: '待分配', 1: '待接单', 2: '已派单', 3: '服务中', 4: '待评价', 5: '已完成', 6: '已取消' }
  return map[s] ?? '未知'
}
const statusType = (s) => {
  const map = { 0: 'warning', 1: 'warning', 2: 'primary', 3: 'primary', 4: 'info', 5: 'success', 6: 'info' }
  return map[s] ?? 'info'
}
const statusGroup = (s) => {
  if (s === 6) return 'cancelled'
  if (s === 5) return 'completed'
  if (s === 4) return 'rating'
  if (s >= 1) return 'processing'
  return 'pending'
}

const filteredWorkorders = computed(() => {
  if (activeStatus.value === 'all') return workorders.value
  return workorders.value.filter(i => i.group === activeStatus.value)
})

const handleStatusChange = () => {}

/** 后端返回 ISO 字符串（如 2026-09-20T20:10:41），转为 2026-09-20 20:10 */
function formatTime(v) {
  if (!v) return '-'
  const s = String(v).replace('T', ' ')
  return s.length > 16 ? s.slice(0, 16) : s
}

async function loadWorkorders() {
  loading.value = true
  try {
    const res = await getOrderList()
    if (res.data.code === 200) {
      workorders.value = (res.data.data || []).map(item => ({
        id: item.id,
        orderNo: item.orderNo,
        serviceName: item.serviceName || (item.itemId ? '服务#' + item.itemId : '服务'),
        serviceDescription: item.serviceDescription || '',
        elder: item.elderlyName || (item.elderlyUserId ? ('老人#' + item.elderlyUserId) : '-'),
        // 是否已由平台派单给服务商：以派单时间（assignedAt）为准
        assigned: !!item.assignedAt,
        assignedAt: item.assignedAt,
        providerName: item.providerName || '',
        createTime: item.createTime,
        status: item.status,
        group: statusGroup(item.status)
      }))
    }
  } catch (e) {
    ElMessage.error('加载工单失败')
  } finally {
    loading.value = false
  }
}

async function loadProviders() {
  try {
    const res = await getProviderList()
    if (res.data.code === 200) {
      providerOptions.value = res.data.data || []
    }
  } catch (e) { /* ignore */ }
}

function openAssign(row) {
  assignForm.value = { orderId: row.id, providerId: null }
  assignVisible.value = true
  loadProviders()
}

async function handleAssign() {
  if (!assignForm.value.providerId) {
    ElMessage.warning('请选择服务商')
    return
  }
  assigning.value = true
  try {
    const res = await assignProvider(assignForm.value.orderId, assignForm.value.providerId)
    if (res.data.code === 200) {
      ElMessage.success('分配成功')
      assignVisible.value = false
      await loadWorkorders()
    } else {
      ElMessage.error(res.data.message || '分配失败')
    }
  } catch (e) {
    ElMessage.error('分配失败')
  } finally {
    assigning.value = false
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(
      `确认删除工单 ${row.orderNo || row.id} 吗？删除后不可恢复。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }
  loading.value = true
  try {
    const res = await deleteOrder(row.id)
    if (res.data.code === 200) {
      ElMessage.success('删除成功')
      await loadWorkorders()
    } else {
      ElMessage.error(res.data.message || '删除失败')
    }
  } catch (e) {
    ElMessage.error('删除失败')
  } finally {
    loading.value = false
  }
}

onMounted(loadWorkorders)
</script>

<style scoped>
.flow-tip {
  margin-bottom: 16px;
}

.status-tabs {
  margin-bottom: 24px;
}

.text-muted {
  color: var(--care-text-secondary, #a8a29e);
  font-size: 12px;
}

.card-header {
  font-weight: 600;
}

/* 紧凑表格：让 9 列在 1366 宽度下也能一屏放下，不出左右滚动条 */
.workorder-table :deep(.el-table__cell) {
  padding: 9px 0;
}
.workorder-table :deep(.cell) {
  padding: 0 8px;
}

.cell-ellipsis {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  color: var(--care-text-secondary, #a8a29e);
  font-size: 12px;
}
</style>
