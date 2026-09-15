<template>
  <div class="provider-audit-page">
    <!-- 状态筛选 -->
    <div class="status-tabs">
      <el-radio-group v-model="activeStatus" @change="handleStatusChange">
        <el-radio-button :label="0">待审核</el-radio-button>
        <el-radio-button :label="1">已通过</el-radio-button>
        <el-radio-button :label="2">已拒绝</el-radio-button>
        <el-radio-button :label="3">补充材料</el-radio-button>
      </el-radio-group>
    </div>

    <el-card shadow="hover" class="audit-card">
      <template #header>
        <div class="card-header">
          <span>服务商审核</span>
        </div>
      </template>

      <el-table
        v-loading="loading"
        :data="providerList"
        stripe
        style="width: 100%"
      >
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="orgName" label="机构名称" width="160" />
        <el-table-column prop="orgCode" label="机构代码" width="160" />
        <el-table-column prop="contactName" label="联系人" width="100" />
        <el-table-column prop="contactPhone" label="联系电话" width="140" />
        <el-table-column prop="address" label="地址" min-width="160" show-overflow-tooltip />
        <el-table-column prop="serviceArea" label="服务区域" width="120" show-overflow-tooltip />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="auditRemark" label="审核备注" width="140" show-overflow-tooltip />
        <el-table-column prop="createdAt" label="提交时间" width="160" />
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="viewDetail(row)">查看详情</el-button>
            <template v-if="row.status === 0 || row.status === 3">
              <el-button link type="success" @click="handleApprove(row)">通过</el-button>
              <el-button link type="danger" @click="openRejectDialog(row)">拒绝</el-button>
            </template>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 拒绝弹窗 -->
    <el-dialog v-model="rejectDialogVisible" title="拒绝原因" width="500px">
      <el-form label-position="top">
        <el-form-item label="拒绝备注">
          <el-input
            v-model="rejectRemark"
            type="textarea"
            :rows="4"
            placeholder="请输入拒绝原因"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rejectDialogVisible = false">取消</el-button>
        <el-button
          type="danger"
          :loading="auditing"
          :disabled="!rejectRemark"
          @click="handleReject"
        >
          确认拒绝
        </el-button>
      </template>
    </el-dialog>

    <!-- 详情抽屉 -->
    <el-drawer
      v-model="detailDrawerVisible"
      title="服务商详情"
      size="500px"
      direction="rtl"
    >
      <div v-loading="detailLoading" class="detail-content">
        <el-descriptions :column="1" border v-if="currentProvider">
          <el-descriptions-item label="ID">{{ currentProvider.id }}</el-descriptions-item>
          <el-descriptions-item label="机构名称">{{ currentProvider.orgName }}</el-descriptions-item>
          <el-descriptions-item label="机构代码">{{ currentProvider.orgCode }}</el-descriptions-item>
          <el-descriptions-item label="联系人">{{ currentProvider.contactName }}</el-descriptions-item>
          <el-descriptions-item label="联系电话">{{ currentProvider.contactPhone }}</el-descriptions-item>
          <el-descriptions-item label="地址">{{ currentProvider.address }}</el-descriptions-item>
          <el-descriptions-item label="服务区域">{{ currentProvider.serviceArea }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusType(currentProvider.status)" effect="light" round>
              {{ statusText(currentProvider.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="审核备注">{{ currentProvider.auditRemark || '无' }}</el-descriptions-item>
          <el-descriptions-item label="提交时间">{{ currentProvider.createdAt }}</el-descriptions-item>
        </el-descriptions>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getProviderByStatus,
  getProviderDetail,
  auditProvider
} from '../api.js'

const loading = ref(false)
const providerList = ref([])
const activeStatus = ref(0)

// 拒绝弹窗
const rejectDialogVisible = ref(false)
const rejectRemark = ref('')
const currentRow = ref(null)
const auditing = ref(false)

// 详情抽屉
const detailDrawerVisible = ref(false)
const detailLoading = ref(false)
const currentProvider = ref(null)

const statusMap = {
  0: { text: '待审核', type: 'warning' },
  1: { text: '已通过', type: 'success' },
  2: { text: '已拒绝', type: 'danger' },
  3: { text: '补充材料', type: 'info' }
}

const statusText = (status) => statusMap[status]?.text || '未知'
const statusType = (status) => statusMap[status]?.type || 'info'

async function loadProviders() {
  loading.value = true
  try {
    const res = await getProviderByStatus(activeStatus.value)
    if (res.data.code === 200) {
      providerList.value = res.data.data || []
    } else {
      ElMessage.error(res.data.message || '加载服务商列表失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '加载服务商列表失败')
  } finally {
    loading.value = false
  }
}

function handleStatusChange() {
  loadProviders()
}

async function handleApprove(row) {
  try {
    await ElMessageBox.confirm(
      `确认通过「${row.orgName}」的审核吗？`,
      '审核通过',
      { confirmButtonText: '确认', cancelButtonText: '取消', type: 'success' }
    )
  } catch {
    return
  }
  auditing.value = true
  try {
    const res = await auditProvider(row.id, 1, '审核通过')
    if (res.data.code === 200) {
      ElMessage.success('审核通过')
      await loadProviders()
    } else {
      ElMessage.error(res.data.message || '操作失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '操作失败')
  } finally {
    auditing.value = false
  }
}

function openRejectDialog(row) {
  currentRow.value = row
  rejectRemark.value = ''
  rejectDialogVisible.value = true
}

async function handleReject() {
  if (!currentRow.value || !rejectRemark.value) return
  auditing.value = true
  try {
    const res = await auditProvider(currentRow.value.id, 2, rejectRemark.value)
    if (res.data.code === 200) {
      ElMessage.success('已拒绝')
      rejectDialogVisible.value = false
      await loadProviders()
    } else {
      ElMessage.error(res.data.message || '操作失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '操作失败')
  } finally {
    auditing.value = false
  }
}

async function viewDetail(row) {
  detailDrawerVisible.value = true
  detailLoading.value = true
  currentProvider.value = null
  try {
    const res = await getProviderDetail(row.id)
    if (res.data.code === 200) {
      currentProvider.value = res.data.data || row
    } else {
      ElMessage.error(res.data.message || '加载详情失败')
      currentProvider.value = row
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '加载详情失败')
    currentProvider.value = row
  } finally {
    detailLoading.value = false
  }
}

onMounted(() => {
  loadProviders()
})
</script>

<style scoped>
.audit-card {
  border-radius: 12px;
}

.status-tabs {
  margin-bottom: 24px;
}

.card-header {
  font-weight: 600;
}

.detail-content {
  padding: 0 4px;
}
</style>
