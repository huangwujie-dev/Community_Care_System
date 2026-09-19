<template>
  <div class="workorder-list-page">
    <div class="status-tabs">
      <el-radio-group v-model="activeStatus" @change="handleStatusChange">
        <el-radio-button value="all">全部</el-radio-button>
        <el-radio-button value="pending">待分配</el-radio-button>
        <el-radio-button value="processing">进行中</el-radio-button>
        <el-radio-button value="completed">已完成</el-radio-button>
        <el-radio-button value="cancelled">已取消</el-radio-button>
      </el-radio-group>
    </div>

    <el-card shadow="hover">
      <template #header>
        <div class="card-header"><span>工单列表</span></div>
      </template>
      <el-table v-loading="loading" :data="filteredWorkorders" stripe style="width: 100%">
        <el-table-column prop="orderNo" label="工单号" min-width="180" />
        <el-table-column prop="serviceName" label="服务类型" min-width="120" />
        <el-table-column label="服务简介" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.serviceDescription || '-' }}</template>
        </el-table-column>
        <el-table-column label="老人" width="110">
          <template #default="{ row }">{{ row.elder }}</template>
        </el-table-column>
        <el-table-column label="服务商" min-width="160">
          <template #default="{ row }">{{ row.provider }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130" align="center">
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
  if (s >= 4) return 'completed'
  if (s >= 1) return 'processing'
  return 'pending'
}

const filteredWorkorders = computed(() => {
  if (activeStatus.value === 'all') return workorders.value
  return workorders.value.filter(i => i.group === activeStatus.value)
})

const handleStatusChange = () => {}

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
        provider: item.providerName || '未分配',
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
.status-tabs {
  margin-bottom: 24px;
}

.card-header {
  font-weight: 600;
}
</style>
