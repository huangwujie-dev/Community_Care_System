<template>
  <div class="provider-workorders-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>我的工单</span>
          <el-button type="primary" size="small" @click="loadWorkorders">刷新</el-button>
        </div>
      </template>

      <el-table
        v-loading="loading"
        :data="workorders"
        stripe
        style="width: 100%"
      >
        <el-table-column prop="id" label="工单ID" width="80" />
        <el-table-column prop="orderNo" label="工单号" width="160" />
        <el-table-column prop="elderlyUserId" label="老人用户ID" width="100" />
        <el-table-column prop="appointmentDate" label="预约日期" width="120" />
        <el-table-column prop="appointmentTime" label="预约时间" width="100" />
        <el-table-column prop="communityId" label="所属社区" width="100">
          <template #default="{ row }">
            <span v-if="row.communityId">社区#{{ row.communityId }}</span>
            <span v-else class="text-muted">未分配</span>
          </template>
        </el-table-column>
        <el-table-column prop="staffId" label="服务人员" width="100">
          <template #default="{ row }">
            <span v-if="row.staffId">员工#{{ row.staffId }}</span>
            <span v-else class="text-muted">未指派</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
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
              v-if="row.status === 2 || row.status === 3"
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
                :label="`${staff.name || '员工#' + staff.id}（${staff.jobTitle || '未填岗位'}）`"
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
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAuth } from '../auth'
import {
  getOrdersByProvider,
  getStaffByProvider,
  dispatchOrder,
  completeOrder
} from '../api.js'

const loading = ref(false)
const workorders = ref([])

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
      ElMessage.success('工单已完成')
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
})
</script>

<style scoped>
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
</style>
