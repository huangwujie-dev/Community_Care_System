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
        <el-table-column label="姓名" min-width="110">
          <template #default="{ row }">
            {{ row.name || row.userName || ('用户#' + row.userId) }}
          </template>
        </el-table-column>
        <el-table-column label="服务项目" min-width="220">
          <template #default="{ row }">
            <span v-if="row.serviceItemNames">{{ row.serviceItemNames }}</span>
            <span v-else-if="row.jobTitle">{{ row.jobTitle }}</span>
            <span v-else class="text-muted">未分配</span>
          </template>
        </el-table-column>
        <el-table-column prop="workPhone" label="手机号" min-width="150" />
        <el-table-column label="所属社区" min-width="160">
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
        <el-table-column label="操作" width="140" fixed="right">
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
        <el-form-item label="服务项目" prop="serviceItemIds">
          <el-select
            ref="serviceItemSelectRef"
            v-model="form.serviceItemIds"
            multiple
            collapse-tags
            collapse-tags-tooltip
            :teleported="false"
            placeholder="请选择服务项目"
            style="width: 100%"
            @mouseenter="onSelectHover('serviceItem', true)"
            @mouseleave="onSelectHover('serviceItem', false)"
          >
            <el-option
              v-for="item in serviceItems"
              :key="item.id"
              :label="item.name"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="所属社区" prop="communityIds">
          <el-select
            ref="communitySelectRef"
            v-model="form.communityIds"
            multiple
            collapse-tags
            collapse-tags-tooltip
            :teleported="false"
            placeholder="请选择所属社区（可多选）"
            style="width: 100%"
            @mouseenter="onSelectHover('community', true)"
            @mouseleave="onSelectHover('community', false)"
          >
            <el-option
              v-for="c in communities"
              :key="c.id"
              :label="c.name"
              :value="c.id"
            />
          </el-select>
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
  deleteStaff,
  getServiceItems,
  getCommunities
} from '../api.js'

const loading = ref(false)
const staffList = ref([])
const serviceItems = ref([])
const communities = ref([])

// 弹窗相关
const formDialogVisible = ref(false)
const isEdit = ref(false)
const submitting = ref(false)
const formRef = ref()
const serviceItemSelectRef = ref()
const communitySelectRef = ref()
const form = reactive({
  id: null,
  name: '',
  workPhone: '',
  serviceItemIds: [],
  communityIds: [],
  status: 1,
  providerId: null
})

const rules = {
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  workPhone: [{ required: true, message: '请输入手机号', trigger: 'blur' }],
  serviceItemIds: [{ required: true, message: '请选择服务项目', trigger: 'change', type: 'array' }]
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
      const list = res.data.data || []
      // 映射服务项目 ID → 名称、社区 ID → 名称
      list.forEach(staff => {
        // 服务项目：jobTitle 存的是逗号分隔的 ID，映射为名称
        if (staff.jobTitle) {
          const ids = staff.jobTitle.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n))
          const names = ids.map(id => {
            const item = serviceItems.value.find(si => si.id === id)
            return item ? item.name : null
          }).filter(Boolean)
          staff.serviceItemNames = names.length > 0 ? names.join('、') : staff.jobTitle
        }
        // 社区：communityId（逗号分隔多 ID）映射为社区名称
        if (staff.communityId) {
          const cIds = String(staff.communityId).split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n))
          const cNames = cIds.map(id => {
            const community = communities.value.find(c => c.id === id)
            return community ? community.name : null
          }).filter(Boolean)
          if (cNames.length > 0) {
            staff.communityName = cNames.join('、')
          }
        }
      })
      staffList.value = list
    } else {
      ElMessage.error(res.data.message || '加载服务人员失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '加载服务人员失败')
  } finally {
    loading.value = false
  }
}

// 悬停展开/移开收起下拉。注意必须配合 el-select 的 :teleported="false"：
// 下拉面板留在表单 DOM 内部，鼠标从输入框移到选项面板上不会触发 mouseleave，
// 否则面板会在点选之前被关闭（上一版就是栽在这里）
function onSelectHover(type, isEnter) {
  const ref = type === 'serviceItem' ? serviceItemSelectRef.value : communitySelectRef.value
  if (!ref) return
  if (isEnter) {
    ref.handleOpen?.()
  } else {
    ref.handleClose?.()
  }
}

function resetForm() {
  form.id = null
  form.name = ''
  form.workPhone = ''
  form.serviceItemIds = []
  form.communityIds = []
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
  // 兼容旧数据：jobTitle 字符串转数组
  if (row.serviceItemIds) {
    form.serviceItemIds = Array.isArray(row.serviceItemIds) ? row.serviceItemIds : JSON.parse(row.serviceItemIds)
  } else if (row.jobTitle) {
    form.serviceItemIds = row.jobTitle.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n))
  } else {
    form.serviceItemIds = []
  }
  // 所属社区：后端存逗号分隔的多社区 ID，编辑时拆成数组
  if (row.communityId) {
    form.communityIds = String(row.communityId).split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n))
  } else {
    form.communityIds = []
  }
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
      const payload = {
        id: form.id,
        name: form.name,
        workPhone: form.workPhone,
        jobTitle: form.serviceItemIds.join(','),
        communityId: form.communityIds.join(','),
        status: form.status,
        providerId: form.providerId
      }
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

async function loadServiceItems() {
  try {
    const res = await getServiceItems()
    if (res.data.code === 200) {
      serviceItems.value = res.data.data || []
    }
  } catch (err) {
    console.error('加载服务项目失败', err)
  }
}

async function loadCommunities() {
  try {
    const res = await getCommunities()
    if (res.data.code === 200) {
      communities.value = res.data.data || []
    }
  } catch (err) {
    console.error('加载社区列表失败', err)
  }
}

onMounted(async () => {
  await Promise.all([loadServiceItems(), loadCommunities()])
  await loadStaffList()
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
