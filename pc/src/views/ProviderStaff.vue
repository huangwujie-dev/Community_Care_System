<template>
  <div class="provider-staff-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>服务人员</span>
          <el-button type="primary" :icon="Plus" size="small" @click="openAddDialog">
            新增人员
          </el-button>
        </div>
      </template>

      <el-table
        v-loading="loading"
        :data="staffList"
        stripe
        style="width: 100%"
      >
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column label="姓名" width="120">
          <template #default="{ row }">
            {{ row.name || row.userName || ('用户#' + row.userId) }}
          </template>
        </el-table-column>
        <el-table-column prop="jobTitle" label="岗位" width="140" />
        <el-table-column prop="workPhone" label="手机号" width="140" />
        <el-table-column label="所属社区" width="120">
          <template #default="{ row }">
            <span v-if="row.communityName">{{ row.communityName }}</span>
            <span v-else-if="row.communityId">社区#{{ row.communityId }}</span>
            <span v-else class="text-muted">未分配</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEditDialog(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="formDialogVisible"
      :title="isEdit ? '编辑服务人员' : '新增服务人员'"
      width="500px"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
      >
        <el-form-item label="姓名" prop="name">
          <el-input v-model="form.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="手机号" prop="workPhone">
          <el-input v-model="form.workPhone" placeholder="请输入手机号" />
        </el-form-item>
        <el-form-item label="岗位" prop="jobTitle">
          <el-input v-model="form.jobTitle" placeholder="请输入岗位" />
        </el-form-item>
        <el-form-item label="所属社区ID" prop="communityId">
          <el-input
            v-model="form.communityId"
            placeholder="请输入社区ID"
            type="number"
          />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-select v-model="form.status" placeholder="请选择状态" style="width: 100%">
            <el-option label="离职" :value="0" />
            <el-option label="在岗" :value="1" />
            <el-option label="休息" :value="2" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          确认
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAuth } from '../auth'
import {
  getStaffByProvider,
  saveStaff,
  updateStaff,
  deleteStaff
} from '../api.js'

const loading = ref(false)
const staffList = ref([])

// 弹窗相关
const formDialogVisible = ref(false)
const isEdit = ref(false)
const submitting = ref(false)
const formRef = ref()
const form = reactive({
  id: null,
  name: '',
  workPhone: '',
  jobTitle: '',
  communityId: null,
  status: 1,
  providerId: null
})

const rules = {
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  workPhone: [{ required: true, message: '请输入手机号', trigger: 'blur' }],
  jobTitle: [{ required: true, message: '请输入岗位', trigger: 'blur' }]
}

function getProviderId() {
  const auth = getAuth()
  if (!auth) return null
  return auth.providerId || auth.id
}

const statusMap = {
  0: { text: '离职', type: 'info' },
  1: { text: '在岗', type: 'success' },
  2: { text: '休息', type: 'warning' }
}

const statusText = (status) => statusMap[status]?.text || '未知'
const statusType = (status) => statusMap[status]?.type || 'info'

async function loadStaffList() {
  const providerId = getProviderId()
  if (!providerId) {
    ElMessage.error('未获取到服务商信息，请重新登录')
    return
  }
  loading.value = true
  try {
    const res = await getStaffByProvider(providerId)
    if (res.data.code === 200) {
      staffList.value = res.data.data || []
    } else {
      ElMessage.error(res.data.message || '加载服务人员失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '加载服务人员失败')
  } finally {
    loading.value = false
  }
}

function resetForm() {
  form.id = null
  form.name = ''
  form.workPhone = ''
  form.jobTitle = ''
  form.communityId = null
  form.status = 1
  form.providerId = getProviderId()
}

function openAddDialog() {
  isEdit.value = false
  resetForm()
  formDialogVisible.value = true
}

function openEditDialog(row) {
  isEdit.value = true
  form.id = row.id
  form.name = row.name || row.userName || ''
  form.workPhone = row.workPhone || ''
  form.jobTitle = row.jobTitle || ''
  form.communityId = row.communityId || null
  form.status = row.status ?? 1
  form.providerId = getProviderId()
  formDialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    submitting.value = true
    try {
      const payload = { ...form }
      const res = isEdit.value
        ? await updateStaff(payload)
        : await saveStaff(payload)
      if (res.data.code === 200) {
        ElMessage.success(isEdit.value ? '编辑成功' : '新增成功')
        formDialogVisible.value = false
        await loadStaffList()
      } else {
        ElMessage.error(res.data.message || '保存失败')
      }
    } catch (err) {
      ElMessage.error(err.response?.data?.message || '保存失败')
    } finally {
      submitting.value = false
    }
  })
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(
      `确认删除服务人员「${row.name || row.userName || row.id}」吗？`,
      '删除确认',
      { confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }
  loading.value = true
  try {
    const res = await deleteStaff(row.id)
    if (res.data.code === 200) {
      ElMessage.success('删除成功')
      await loadStaffList()
    } else {
      ElMessage.error(res.data.message || '删除失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '删除失败')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadStaffList()
})
</script>

<style scoped>
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
}

.text-muted {
  color: var(--care-text-secondary);
}
</style>
