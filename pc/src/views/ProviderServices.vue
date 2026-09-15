<template>
  <div class="provider-services-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>我的服务</span>
          <el-button type="primary" :icon="Plus" size="small" @click="openAddDialog">
            新增服务
          </el-button>
        </div>
      </template>

      <div v-loading="loading" class="service-list-wrapper">
        <el-row :gutter="24">
          <el-col :xs="24" :sm="12" :lg="8" v-for="service in services" :key="service.id">
            <el-card shadow="hover" class="service-card">
              <div class="service-header">
                <h3 class="service-name">
                  {{ service.serviceName || service.name || '未命名服务' }}
                </h3>
                <el-tag :type="serviceStatusType(service.status)" effect="light" round>
                  {{ serviceStatusText(service.status) }}
                </el-tag>
              </div>
              <p class="service-desc">
                {{ service.description || service.itemDesc || '暂无描述' }}
              </p>
              <p class="service-price">
                ¥{{ service.price ?? service.itemPrice ?? '-' }}
                <span class="service-unit">{{ service.unit || service.itemUnit || '/次' }}</span>
              </p>
              <div class="service-actions">
                <el-button size="small" @click="openEditDialog(service)">编辑</el-button>
                <el-button size="small" type="danger" @click="handleDelete(service)">删除</el-button>
              </div>
            </el-card>
          </el-col>
          <!-- 新增服务占位卡片 -->
          <el-col :xs="24" :sm="12" :lg="8">
            <div class="add-service-card" @click="openAddDialog">
              <el-icon size="32" color="#a8a29e"><Plus /></el-icon>
              <span class="add-text">新增服务</span>
            </div>
          </el-col>
        </el-row>

        <el-empty v-if="!loading && services.length === 0" description="暂无服务，点击新增" />
      </div>
    </el-card>

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="formDialogVisible"
      :title="isEdit ? '编辑服务' : '新增服务'"
      width="500px"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
      >
        <el-form-item label="服务名称" prop="serviceName">
          <el-input v-model="form.serviceName" placeholder="请输入服务名称" />
        </el-form-item>
        <el-form-item label="服务描述" prop="description">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="3"
            placeholder="请输入服务描述"
          />
        </el-form-item>
        <el-form-item label="价格" prop="price">
          <el-input v-model="form.price" placeholder="请输入价格" type="number" />
        </el-form-item>
        <el-form-item label="计价单位" prop="unit">
          <el-input v-model="form.unit" placeholder="如：/次、/份、/小时" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-select v-model="form.status" placeholder="请选择状态" style="width: 100%">
            <el-option label="已上架" :value="1" />
            <el-option label="已下架" :value="0" />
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
  getProviderServices,
  saveProviderService,
  updateProviderService,
  deleteProviderService
} from '../api.js'

const loading = ref(false)
const services = ref([])

// 弹窗相关
const formDialogVisible = ref(false)
const isEdit = ref(false)
const submitting = ref(false)
const formRef = ref()
const form = reactive({
  id: null,
  providerId: null,
  serviceName: '',
  description: '',
  price: null,
  unit: '/次',
  status: 1
})

const rules = {
  serviceName: [{ required: true, message: '请输入服务名称', trigger: 'blur' }],
  price: [{ required: true, message: '请输入价格', trigger: 'blur' }]
}

function getProviderId() {
  const auth = getAuth()
  if (!auth) return null
  return auth.providerId || auth.id
}

const serviceStatusMap = {
  0: { text: '已下架', type: 'info' },
  1: { text: '已上架', type: 'success' }
}

const serviceStatusText = (status) => serviceStatusMap[status]?.text || '未知'
const serviceStatusType = (status) => serviceStatusMap[status]?.type || 'info'

async function loadServices() {
  const providerId = getProviderId()
  if (!providerId) {
    ElMessage.error('未获取到服务商信息，请重新登录')
    return
  }
  loading.value = true
  try {
    const res = await getProviderServices(providerId)
    if (res.data.code === 200) {
      services.value = res.data.data || []
    } else {
      ElMessage.error(res.data.message || '加载服务列表失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '加载服务列表失败')
  } finally {
    loading.value = false
  }
}

function resetForm() {
  form.id = null
  form.providerId = getProviderId()
  form.serviceName = ''
  form.description = ''
  form.price = null
  form.unit = '/次'
  form.status = 1
}

function openAddDialog() {
  isEdit.value = false
  resetForm()
  formDialogVisible.value = true
}

function openEditDialog(row) {
  isEdit.value = true
  form.id = row.id
  form.providerId = row.providerId || getProviderId()
  form.serviceName = row.serviceName || row.name || ''
  form.description = row.description || row.itemDesc || ''
  form.price = row.price ?? row.itemPrice ?? null
  form.unit = row.unit || row.itemUnit || '/次'
  form.status = row.status ?? 1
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
        ? await updateProviderService(payload)
        : await saveProviderService(payload)
      if (res.data.code === 200) {
        ElMessage.success(isEdit.value ? '编辑成功' : '新增成功')
        formDialogVisible.value = false
        await loadServices()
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
      `确认删除服务「${row.serviceName || row.name || row.id}」吗？`,
      '删除确认',
      { confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }
  loading.value = true
  try {
    const res = await deleteProviderService(row.id)
    if (res.data.code === 200) {
      ElMessage.success('删除成功')
      await loadServices()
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
  loadServices()
})
</script>

<style scoped>
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
}

.service-list-wrapper {
  min-height: 200px;
}

.service-card {
  border-radius: 12px;
  margin-bottom: 24px;
}

.service-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.service-name {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
}

.service-desc {
  font-size: 14px;
  color: var(--care-text-secondary);
  min-height: 40px;
  margin: 0 0 12px;
}

.service-price {
  font-size: 24px;
  font-weight: 700;
  margin: 0 0 16px;
}

.service-unit {
  font-size: 14px;
  font-weight: 400;
  color: var(--care-text-secondary);
}

.service-actions {
  display: flex;
  gap: 8px;
}

.add-service-card {
  height: 100%;
  min-height: 200px;
  border: 1px dashed var(--care-border);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--care-text-secondary);
  cursor: pointer;
  transition: border-color 0.2s;
  margin-bottom: 24px;
}

.add-service-card:hover {
  border-color: var(--care-primary);
}

.add-text {
  margin-top: 8px;
  font-size: 14px;
}
</style>
